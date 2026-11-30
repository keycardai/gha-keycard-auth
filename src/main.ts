import * as core from "@actions/core";
import * as fs from "fs";
import { cleanupFile } from "./cleanup-file";
import {
  parseInputs,
  type CredentialSpec,
  type Inputs,
  type ProviderCredentialSpec,
} from "./inputs";
import { discoverTokenEndpoint } from "./discovery";
import { getGithubOidcToken } from "./oidc";
import { exchangeForResource } from "./exchange";
import { exportEnv } from "./exporters/env";
import { exportFile } from "./exporters/file";
import { orchestrate, type ExchangeOutcome } from "./orchestrate";
import { credentialsRoot, manifestPath } from "./paths";
import { getProvider, isProviderType } from "./providers";

/**
 * The CredentialSpec union has env/file literal-typed and
 * ProviderCredentialSpec.type as `string` (provider key, opaque to the
 * dispatcher). TS can't discriminate via the literal alone because
 * `string` overlaps the literals. These predicates do the narrowing
 * explicitly.
 */
function isProviderSpec(spec: CredentialSpec): spec is ProviderCredentialSpec {
  return isProviderType(spec.type) && spec.type !== "env" && spec.type !== "file";
}
function isEnvSpec(
  spec: CredentialSpec,
): spec is { resource: string; scope?: string; type: "env"; envName: string } {
  return spec.type === "env" && !isProviderSpec(spec);
}
function isFileSpec(
  spec: CredentialSpec,
): spec is {
  resource: string;
  scope?: string;
  type: "file";
  filePath: string;
  fileMode: string;
} {
  return spec.type === "file" && !isProviderSpec(spec);
}

async function run(): Promise<void> {
  const inputs = parseInputs();
  const createdFiles: { path: string; fd: number }[] = [];
  let rollback: (() => void) | undefined;

  try {
    await orchestrate(inputs, {
      discoverTokenEndpoint,
      getOidcToken: getGithubOidcToken,
      exchange: makeExchange(inputs),
      applyCredential: (spec, outcome) => {
        rollback ??= prepareRollback(createdFiles);
        applyCredential(spec, outcome, (path, fd) => createdFiles.push({ path, fd }));
      },
      log: (message) => core.info(message),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    try {
      rollback?.();
    } catch (rollbackError) {
      const rollbackMessage = rollbackError instanceof Error ? rollbackError.message : String(rollbackError);
      throw new AggregateError([err, rollbackError], `${message}\n${rollbackMessage}`);
    }
    if (!inputs.allowFailure) throw err;
    core.warning(
      `Keycard Auth failed; allow-failure is enabled so the step ` +
        `will succeed without exporting credentials. Downstream steps ` +
        `must detect missing credentials and route to a fallback. ` +
        `Underlying error: ${message}`,
    );
  } finally {
    for (const { fd } of createdFiles) fs.closeSync(fd);
  }
}

function prepareRollback(createdFiles: { path: string; fd: number }[]): () => void {
  // M2 mitigation: trust the runner's GITHUB_ENV path, not workflow input.
  // Keep the pre-apply length so rollback can retract our appended commands.
  const envFile = process.env.GITHUB_ENV;
  const envFileSize = envFile ? fs.statSync(envFile).size : undefined;
  const env = { ...process.env };
  // M1/M2 mitigations: snapshot the action-managed manifest, not runner state.
  // Restore its bytes verbatim; if recreated, request owner-only mode (0o600).
  const manifest = manifestPath();
  const originalManifest = fs.existsSync(manifest) ? fs.readFileSync(manifest) : undefined;

  // H5 mitigation: rollback leaves setSecret masks registered to redact logs.
  return () => {
    for (const name of Object.keys(process.env)) {
      if (!Object.hasOwn(env, name)) delete process.env[name];
    }
    for (const [name, value] of Object.entries(env)) {
      if (value !== undefined && process.env[name] !== value) process.env[name] = value;
    }

    const restore = [
      () => {
        if (envFile && envFileSize !== undefined && fs.statSync(envFile).size !== envFileSize) {
          fs.truncateSync(envFile, envFileSize);
        }
      },
      ...createdFiles.map(({ path, fd }) => () => cleanupFile(path, credentialsRoot(), fd)),
      () => {
        if (!originalManifest) {
          fs.rmSync(manifest, { force: true });
        } else if (!fs.existsSync(manifest) || !originalManifest.equals(fs.readFileSync(manifest))) {
          fs.writeFileSync(manifest, originalManifest, { mode: 0o600 });
        }
      },
    ];
    const failures: unknown[] = [];
    for (const operation of restore) {
      try {
        operation();
      } catch (err) {
        failures.push(err);
      }
    }
    if (failures.length) {
      throw new Error(`Could not roll back credential application: ${failures.map(String).join("; ")}`);
    }
  };
}

/**
 * Wrap the base Keycard STS exchange so that provider-typed credentials
 * transparently chain into their downstream IdP's token endpoint. Provider
 * lookup is by string; this dispatcher has no per-provider knowledge.
 *
 * Keeping the second hop inside the exchange step preserves orchestrate.ts's
 * atomic semantics: a failure here aborts Phase 1 before any exporter runs.
 */
function makeExchange(inputs: Inputs) {
  const specByResource = new Map<string, CredentialSpec>();
  for (const spec of inputs.credentials) {
    specByResource.set(spec.resource, spec);
  }

  return async (args: {
    tokenEndpoint: string;
    oidcToken: string;
    resource: string;
    scope?: string;
    clientId?: string;
  }): Promise<ExchangeOutcome> => {
    const keycardToken = await exchangeForResource(args);
    const spec = specByResource.get(args.resource);
    if (!spec || !isProviderSpec(spec)) {
      return { kind: "raw", token: keycardToken };
    }
    const provider = getProvider(spec.type);
    const distribute = await provider.exchange({
      keycardJwt: keycardToken,
      config: spec.config,
      envName: spec.envName,
    });
    return { kind: "bundle", providerType: spec.type, distribute };
  };
}

function applyCredential(
  spec: CredentialSpec,
  outcome: ExchangeOutcome,
  onCreate: (path: string, fd: number) => void,
): void {
  // M2 mitigation: @actions/core falls back to an irreversible stdout command.
  if ((outcome.kind === "bundle" || isEnvSpec(spec)) && !process.env.GITHUB_ENV) {
    throw new Error("GITHUB_ENV is not set; cannot safely export environment credentials");
  }
  if (outcome.kind === "bundle") {
    outcome.distribute();
    return;
  }
  // Raw outcome — must be a primitive (env/file) variant; provider specs
  // produce bundle outcomes.
  if (isEnvSpec(spec)) {
    exportEnv(spec.envName, outcome.token);
    return;
  }
  if (isFileSpec(spec)) {
    const written = exportFile(spec.filePath, spec.fileMode, outcome.token, onCreate);
    core.info(`wrote credential to ${written}`);
    return;
  }
  throw new Error(
    `Internal error: raw outcome for non-primitive spec type "${spec.type}"`,
  );
}

run().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  core.setFailed(message);
});
