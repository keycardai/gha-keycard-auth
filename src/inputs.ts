import * as core from "@actions/core";
import * as yaml from "js-yaml";
import { parseMode } from "./exporters/file";
import {
  arePathsNested,
  credentialsRootPath,
  normalizePathForComparison,
  resolveCredentialPath,
} from "./paths";
import { getProvider, isProviderType, PROVIDERS } from "./providers";

/**
 * Provider-typed credentials share a single generic spec shape. The
 * provider validates its own `config` block; nothing else in the
 * system knows or needs to know what's in it.
 */
export interface ProviderCredentialSpec {
  resource: string;
  scope?: string;
  /** Provider key — must be a member of PROVIDERS. */
  type: string;
  /** Optional override for the provider's default output env-var. */
  envName?: string;
  /** Provider-specific YAML block, opaque to everything outside the provider. */
  config: Record<string, unknown>;
}

export type CredentialSpec =
  | {
      resource: string;
      scope?: string;
      type: "env";
      envName: string;
    }
  | {
      resource: string;
      scope?: string;
      type: "file";
      filePath: string;
      fileMode: string;
    }
  | ProviderCredentialSpec;

export interface Inputs {
  zoneUrl: string;
  audience: string;
  clientId?: string;
  credentials: CredentialSpec[];
  allowFailure: boolean;
}

export function parseInputs(): Inputs {
  const zoneUrl = parseZoneUrl(required("zone-url"));
  const audience = parseAudience(core.getInput("audience").trim(), zoneUrl);
  const clientId = core.getInput("client-id").trim() || undefined;
  if (clientId && /\s/.test(clientId)) {
    throw new Error("client-id must not contain whitespace");
  }
  const credentialsRaw = required("credentials");
  const allowFailure = parseAllowFailure(core.getInput("allow-failure").trim());

  let parsed: unknown;
  try {
    parsed = yaml.load(credentialsRaw, { schema: yaml.CORE_SCHEMA.withTags(yaml.mergeTag) });
  } catch (err) {
    throw new Error(`credentials input is not valid YAML: ${(err as Error).message}`);
  }

  if (!Array.isArray(parsed)) {
    throw new Error("credentials input must be a YAML list");
  }
  if (parsed.length === 0) {
    throw new Error(
      'credentials input must contain at least one entry. Example:\n' +
        '  credentials: |\n' +
        '    - resource: urn:example:resource\n' +
        '      type: env\n' +
        '      env-name: MY_TOKEN',
    );
  }

  const seenFilePaths = new Map<string, number>();
  const credentials = parsed.map((entry, i) => parseCredential(entry, i, seenFilePaths));

  return { zoneUrl, audience, clientId, credentials, allowFailure };
}

/**
 * Parse the allow-failure break-glass flag. Empty string (from an unset
 * `vars.KEYCARD_ALLOW_FAILURE` wired into the input) and the literal "false"
 * both resolve to false; only the literal "true" enables soft-fail. Reject
 * anything else loudly so a typo like "yes" / "1" / "True" doesn't silently
 * leave the bypass disabled when an operator thinks they enabled it.
 */
function parseAllowFailure(raw: string): boolean {
  if (raw === "" || raw === "false") return false;
  if (raw === "true") return true;
  throw new Error(
    `allow-failure must be "true" or "false" (got "${raw}"). ` +
      `Typically sourced from an org-level Actions variable, e.g. ` +
      `allow-failure: \${{ vars.KEYCARD_ALLOW_FAILURE }}.`,
  );
}

/**
 * L1 mitigation — parse zone-url through the URL parser, require https,
 * reject userinfo, return a normalized origin form (no trailing slash).
 *
 * Allowing http://localhost is intentional for local action development;
 * any other http:// is rejected.
 */
function parseZoneUrl(raw: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`zone-url is not a valid URL: ${raw}`);
  }
  if (parsed.username || parsed.password) {
    throw new Error("zone-url must not contain userinfo");
  }
  const isLocalhost =
    parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && isLocalhost)) {
    throw new Error(`zone-url must use https (got ${parsed.protocol})`);
  }
  // Strip trailing slash and any path; we always derive paths from the origin.
  const origin = `${parsed.protocol}//${parsed.host}`;
  const pathless = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/+$/, "");
  return origin + pathless;
}

/**
 * Accept any non-empty audience, defaulting to zone-url.
 * The threat model matches setting a GitHub OIDC token's audience directly.
 * The origin check and no-redirect policy limit where the token is sent, not its audience.
 */
function parseAudience(raw: string, zoneUrl: string): string {
  return raw || zoneUrl;
}

function parseCredential(
  entry: unknown,
  index: number,
  seenFilePaths: Map<string, number>,
): CredentialSpec {
  if (!isRecord(entry)) {
    throw new Error(`credentials[${index}] must be a mapping`);
  }
  const resource = stringField(entry, "resource", index);
  const type = stringField(entry, "type", index);
  const scope = optionalStringField(entry, "scope", index);

  switch (type) {
    case "env": {
      const envName = stringField(entry, "env-name", index);
      validateEnvName(envName, index);
      return { resource, scope, type: "env", envName };
    }
    case "file": {
      const filePath = stringField(entry, "file-path", index);
      const fileMode = parseFileMode(entry["file-mode"], index);
      parseMode(fileMode);
      const resolved = resolveCredentialPath(filePath, credentialsRootPath());
      const normalized = normalizePathForComparison(resolved);
      const existingIndex = seenFilePaths.get(normalized);
      if (existingIndex !== undefined) {
        throw new Error(
          `credentials[${index}].file-path "${filePath}" resolves to the same path as credentials[${existingIndex}]`,
        );
      }
      for (const [seenPath, seenIndex] of seenFilePaths) {
        if (arePathsNested(normalized, seenPath)) {
          throw new Error(
            `credentials[${index}].file-path "${filePath}" conflicts with credentials[${seenIndex}]: one path is nested under the other`,
          );
        }
      }
      seenFilePaths.set(normalized, index);
      return { resource, scope, type: "file", filePath, fileMode };
    }
    default:
      if (isProviderType(type)) {
        return parseProviderCredential(type, entry, resource, scope, index);
      }
      throw new Error(
        `credentials[${index}].type must be "env", "file", or one of [${Object.keys(PROVIDERS).join(", ")}] (got "${type}")`,
      );
  }
}

/**
 * Parse a provider-typed credential entry. The provider validates its
 * own config block; everything else here is cross-cutting (resource,
 * scope, env-name override, rejecting fields that don't apply).
 */
function parseProviderCredential(
  type: string,
  entry: Record<string, unknown>,
  resource: string,
  scope: string | undefined,
  index: number,
): ProviderCredentialSpec {
  const provider = getProvider(type);
  // Provider-specific config block lives under a key matching the provider
  // type (e.g. `pulumi:` for type: pulumi).
  const rawConfig = entry[type];
  provider.validate(rawConfig, index);
  // After validate, the block is known to be a record. We pass the
  // unvalidated value through; the provider re-narrows it inside exchange.
  const config: Record<string, unknown> = isRecord(rawConfig) ? rawConfig : {};

  const rawEnvName = optionalStringField(entry, "env-name", index);
  if (rawEnvName) validateEnvName(rawEnvName, index);
  rejectField(entry, "file-path", type, index);
  rejectField(entry, "file-mode", type, index);

  return {
    resource,
    scope,
    type,
    envName: rawEnvName,
    config,
  };
}

/**
 * Reject env names that would let a workflow author hijack the runner's
 * execution environment. The most direct attack is `env-name: PATH` — that
 * silently replaces `$PATH` for every subsequent step, redirecting binary
 * lookups to attacker-controlled directories. Same shape applies to
 * NODE_OPTIONS (arbitrary code via --require), LD_PRELOAD (shared-object
 * injection), and the GHA/runner-controlled namespaces.
 *
 * We also enforce POSIX identifier syntax (^[A-Z_][A-Z0-9_]*$). The kernel
 * accepts lowercase, but mixed case in env vars is a footgun multiplier and
 * we want loud failures, not subtle ones.
 */
const ENV_NAME_REGEX = /^[A-Z_][A-Z0-9_]*$/;
const RESERVED_ENV_PREFIXES = [
  "GITHUB_",
  "RUNNER_",
  "ACTIONS_",
  "INPUT_",
  // Bash exported function namespace ("Shellshock"-class). Setting any
  // BASH_FUNC_* env var redefines a shell function for every subsequent
  // bash invocation.
  "BASH_FUNC_",
];
const RESERVED_ENV_NAMES = new Set([
  "PATH",
  "LD_PRELOAD",
  "LD_LIBRARY_PATH",
  "DYLD_INSERT_LIBRARIES",
  "DYLD_LIBRARY_PATH",
  "NODE_OPTIONS",
  "NODE_PATH",
  "HOME",
  "USER",
  "SHELL",
  "PWD",
  "IFS",
  "PS1",
  "PS2",
  "PS4",
  "CDPATH",
  "BASH_ENV",
  "ENV",
  "PYTHONPATH",
  "PYTHONSTARTUP",
  "PYTHONHOME",
  "PERL5LIB",
  "PERL5OPT",
  "RUBYOPT",
  "RUBYLIB",
  // JVM analog of NODE_OPTIONS — injects flags into every JVM launched in
  // subsequent steps.
  "JAVA_TOOL_OPTIONS",
  "_JAVA_OPTIONS",
  // Redirects npm's binary install location, hijacking subsequent
  // `npm install -g` invocations.
  "NPM_CONFIG_PREFIX",
]);

/**
 * Read the workflow-supplied `file-mode` string before validating its mode bits.
 *
 * YAML 1.2 / js-yaml parses `file-mode: 0600` as the **integer 600** and
 * `file-mode: 0o400` as the **integer 256**. That is not what the user
 * means — they mean octal modes — and silently accepting the coerced value
 * would either grant an unintended permission set or fall through to the
 * default. We reject numbers with an explicit "quote it" hint so users get
 * a one-line fix path rather than a confusing downstream error.
 */
function parseFileMode(raw: unknown, index: number): string {
  if (raw === undefined || raw === null) return "0600";
  if (typeof raw === "number") {
    throw new Error(
      `credentials[${index}].file-mode was parsed as the number ${raw}, ` +
        `not an octal mode string. YAML treats unquoted values like 0600 as ` +
        `decimal integers. Quote the value to keep it as a string ` +
        `(e.g. file-mode: "0600").`,
    );
  }
  if (typeof raw !== "string") {
    throw new Error(
      `credentials[${index}].file-mode must be a quoted octal string ` +
        `(e.g. "0600", "0400"); got ${typeof raw}.`,
    );
  }
  if (raw.length === 0) {
    throw new Error(
      `credentials[${index}].file-mode is empty. Omit the field to use the ` +
        `default of "0600", or set a quoted octal string.`,
    );
  }
  return raw;
}

function validateEnvName(name: string, index: number): void {
  if (!ENV_NAME_REGEX.test(name)) {
    throw new Error(
      `credentials[${index}].env-name must match ${ENV_NAME_REGEX.source} (got "${name}")`,
    );
  }
  for (const prefix of RESERVED_ENV_PREFIXES) {
    if (name.startsWith(prefix)) {
      throw new Error(
        `credentials[${index}].env-name "${name}" uses reserved prefix "${prefix}"`,
      );
    }
  }
  if (RESERVED_ENV_NAMES.has(name)) {
    throw new Error(
      `credentials[${index}].env-name "${name}" is reserved and cannot be overwritten`,
    );
  }
}

function required(name: string): string {
  const value = core.getInput(name).trim();
  if (!value) throw new Error(`input "${name}" is required`);
  return value;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function stringField(
  entry: Record<string, unknown>,
  key: string,
  index: number,
): string {
  const v = entry[key];
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(`credentials[${index}].${key} is required and must be a string`);
  }
  return v;
}

function optionalStringField(
  entry: Record<string, unknown>,
  key: string,
  index: number,
): string | undefined {
  const v = entry[key];
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(`credentials[${index}].${key} must be a non-empty string when present`);
  }
  return v;
}

function rejectField(
  entry: Record<string, unknown>,
  key: string,
  type: string,
  index: number,
): void {
  if (entry[key] !== undefined) {
    throw new Error(
      `credentials[${index}].${key} is not valid for type "${type}"`,
    );
  }
}
