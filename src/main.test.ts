import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as core from "@actions/core";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

const { values } = vi.hoisted(() => ({ values: {} as Record<string, string> }));

vi.mock("@actions/core", () => ({
  getInput: vi.fn((name: string) => values[name] ?? ""),
  getIDToken: vi.fn().mockResolvedValue("OIDC_JWT"),
  setSecret: vi.fn(),
  exportVariable: vi.fn((name: string, value: string) => {
    process.env[name] = value;
    fs.appendFileSync(process.env.GITHUB_ENV!, `${name}=${value}\n`);
  }),
  info: vi.fn(),
  setFailed: vi.fn(),
  warning: vi.fn(),
}));

describe("main", () => {
  let tempDir: string;
  let envFile: string;

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    Object.assign(values, {
      "zone-url": "https://zone.keycard.cloud",
      credentials: "- resource: urn:pulumi:org:acme\n  type: pulumi\n  pulumi:\n    organization: acme",
    });
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "keycard-main-"));
    envFile = path.join(tempDir, "github-env");
    fs.writeFileSync(envFile, "EXISTING=value\n");
    vi.stubEnv("RUNNER_TEMP", tempDir);
    vi.stubEnv("GITHUB_ENV", envFile);
    vi.stubEnv("PULUMI_ACCESS_TOKEN", undefined);
    vi.stubEnv("TEST_CREDENTIAL", undefined);
  });

  afterEach(() => {
    for (const key of Object.keys(values)) delete values[key];
    vi.mocked(core.info).mockReset();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it.each([
    ["", "https://github.com/acme-corp"],
    ["  client-123  ", "custom-audience"],
  ])("threads client-id %j and audience %j only to the appropriate endpoints", async (clientId, audience) => {
    values["client-id"] = clientId;
    values.audience = audience;
    const fetchImpl = vi.fn(async (url: string) => {
      const body = url.endsWith("/.well-known/oauth-authorization-server")
        ? { token_endpoint: "https://zone.keycard.cloud/oauth/2/token" }
        : { access_token: "ACCESS_TOKEN" };
      return {
        ok: true,
        status: 200,
        json: async () => body,
        text: async () => JSON.stringify(body),
      };
    });
    vi.stubGlobal("fetch", fetchImpl);

    await import("./main");
    await vi.waitFor(() => {
      expect(core.info).toHaveBeenCalledWith("Successfully fetched 1 credential(s).");
    });
    expect(core.setFailed).not.toHaveBeenCalled();
    expect(core.getIDToken).toHaveBeenCalledWith(audience);
    const requests = fetchImpl.mock.calls as unknown as [string, RequestInit][];
    const sts = requests.find(([url]) => url === "https://zone.keycard.cloud/oauth/2/token");
    expect(new URLSearchParams(sts![1].body as string).get("client_id")).toBe(clientId.trim() || null);
    const pulumi = requests.find(([url]) => url === "https://api.pulumi.com/api/oauth/token");
    expect(JSON.parse(pulumi![1].body as string)).toEqual({
      grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
      audience: "urn:pulumi:org:acme",
      subject_token: "ACCESS_TOKEN",
      subject_token_type: "urn:ietf:params:oauth:token-type:id_token",
      requested_token_type: "urn:pulumi:token-type:access_token:organization",
    });
  });

  it("fails without exporting credentials when input validation fails and allow-failure is true", async () => {
    values["allow-failure"] = "true";
    values["client-id"] = "bad client id";

    await import("./main");
    await vi.waitFor(() => expect(core.setFailed).toHaveBeenCalledWith(
      expect.stringContaining("client-id must not contain whitespace"),
    ));
    expect(core.warning).not.toHaveBeenCalled();
    expect(core.getIDToken).not.toHaveBeenCalled();
    expect(core.exportVariable).not.toHaveBeenCalled();
  });

  it.each([
    { allowFailure: "false", filePath: "token.txt", fileMode: "0644", error: "grants group or world access" },
    { allowFailure: "true", filePath: "token.txt", fileMode: "0644", error: "grants group or world access" },
    { allowFailure: "false", filePath: "../token.txt", fileMode: "0600", error: "escapes the credentials root" },
    { allowFailure: "true", filePath: "../token.txt", fileMode: "0600", error: "escapes the credentials root" },
    { allowFailure: "false", filePath: "cleanup-manifest.json", fileMode: "0600", error: 'resolves to reserved path "cleanup-manifest.json"' },
    { allowFailure: "true", filePath: "cleanup-manifest.json", fileMode: "0600", error: 'resolves to reserved path "cleanup-manifest.json"' },
    { allowFailure: "false", filePath: "Cleanup-Manifest.json", fileMode: "0600", error: 'resolves to reserved path "cleanup-manifest.json"' },
    { allowFailure: "true", filePath: "Cleanup-Manifest.json", fileMode: "0600", error: 'resolves to reserved path "cleanup-manifest.json"' },
    { allowFailure: "false", filePath: "nested/../cleanup-manifest.json", fileMode: "0600", error: 'resolves to reserved path "cleanup-manifest.json"' },
    { allowFailure: "true", filePath: "nested/../cleanup-manifest.json", fileMode: "0600", error: 'resolves to reserved path "cleanup-manifest.json"' },
  ])(
    "rejects file-path=$filePath and file-mode=$fileMode before exchange with allow-failure=$allowFailure",
    async ({ allowFailure, filePath, fileMode, error }) => {
      values["allow-failure"] = allowFailure;
      values.credentials = [
        "- resource: urn:example:file",
        "  type: file",
        `  file-path: ${filePath}`,
        `  file-mode: "${fileMode}"`,
      ].join("\n");
      mockTokenResponses();

      await import("./main");
      await vi.waitFor(() => expect(core.setFailed).toHaveBeenCalledWith(expect.stringContaining(error)));
      expect(core.warning).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
      expect(core.getIDToken).not.toHaveBeenCalled();
    },
  );

  it.each([
    { allowFailure: "false", first: "token.txt", second: "token.txt", error: "resolves to the same path as credentials[0]" },
    { allowFailure: "true", first: "token.txt", second: "token.txt", error: "resolves to the same path as credentials[0]" },
    { allowFailure: "false", first: "dir/token.txt", second: "dir/sub/../token.txt", error: "resolves to the same path as credentials[0]" },
    { allowFailure: "true", first: "dir/token.txt", second: "dir/sub/../token.txt", error: "resolves to the same path as credentials[0]" },
    { allowFailure: "false", first: "Token.txt", second: "token.txt", error: "resolves to the same path as credentials[0]" },
    { allowFailure: "true", first: "Token.txt", second: "token.txt", error: "resolves to the same path as credentials[0]" },
    { allowFailure: "false", first: "a/token", second: "a/token/sub", error: "one path is nested under the other" },
    { allowFailure: "true", first: "a/token", second: "a/token/sub", error: "one path is nested under the other" },
    { allowFailure: "false", first: "a/token/sub", second: "a/token", error: "one path is nested under the other" },
    { allowFailure: "true", first: "a/token/sub", second: "a/token", error: "one path is nested under the other" },
    { allowFailure: "false", first: "A/Token", second: "a/token/sub", error: "one path is nested under the other" },
    { allowFailure: "true", first: "A/Token", second: "a/token/sub", error: "one path is nested under the other" },
  ])(
    "rejects conflicting file-paths ($first and $second) before exchange with allow-failure=$allowFailure",
    async ({ allowFailure, first, second, error }) => {
      values["allow-failure"] = allowFailure;
      values.credentials = [
        "- resource: urn:example:first",
        "  type: file",
        `  file-path: ${first}`,
        "- resource: urn:example:second",
        "  type: file",
        `  file-path: ${second}`,
      ].join("\n");
      mockTokenResponses();

      await import("./main");
      await vi.waitFor(() => expect(core.setFailed).toHaveBeenCalledWith(
        expect.stringContaining(error),
      ));
      expect(core.warning).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
      expect(core.getIDToken).not.toHaveBeenCalled();
    },
  );

  it.each(["", "false", "true"])(
    "with allow-failure=%j leaves no successful exchanges exported when one exchange fails",
    async (allowFailure) => {
      values["allow-failure"] = allowFailure;
      values.credentials = [
        "- resource: urn:example:success",
        "  type: env",
        "  env-name: TEST_CREDENTIAL",
        "- resource: urn:example:failure",
        "  type: env",
        "  env-name: FAILED_CREDENTIAL",
      ].join("\n");
      mockTokenResponses();

      await import("./main");
      await vi.waitFor(() => expect(allowFailure === "true" ? core.warning : core.setFailed)
        .toHaveBeenCalledWith(expect.stringContaining("no credentials were exported")));
      expect(allowFailure === "true" ? core.setFailed : core.warning).not.toHaveBeenCalled();
      expect(core.exportVariable).not.toHaveBeenCalled();
    },
  );

  it.each(["false", "true"])(
    "with allow-failure=%j rolls back env and file credentials when a later export fails",
    async (allowFailure) => {
      values["allow-failure"] = allowFailure;
      values.credentials += [
        "",
        "- resource: urn:example:file",
        "  type: file",
        "  file-path: first.txt",
        "- resource: urn:example:collision",
        "  type: file",
        "  file-path: existing.txt",
      ].join("\n");
      vi.stubEnv("PULUMI_ACCESS_TOKEN", "existing-token");
      const root = path.join(tempDir, "keycard-auth");
      fs.mkdirSync(root);
      fs.writeFileSync(path.join(root, "existing.txt"), "existing-file");
      mockTokenResponses();

      await import("./main");
      await vi.waitFor(() => expect(allowFailure === "true" ? core.warning : core.setFailed)
        .toHaveBeenCalledWith(expect.stringContaining("EEXIST")));
      expect(allowFailure === "true" ? core.setFailed : core.warning).not.toHaveBeenCalled();
      expect(core.exportVariable).toHaveBeenCalledWith("PULUMI_ACCESS_TOKEN", "ACCESS_TOKEN");
      expect(process.env.PULUMI_ACCESS_TOKEN).toBe("existing-token");
      expect(fs.readFileSync(envFile, "utf8")).toBe("EXISTING=value\n");
      expect(fs.readdirSync(root)).toEqual(["existing.txt"]);
      expect(fs.readFileSync(path.join(root, "existing.txt"), "utf8")).toBe("existing-file");
    },
  );

  it("zero-overwrites a read-only file before unlinking it on rollback", async () => {
    values["allow-failure"] = "true";
    values.credentials = [
      "- resource: urn:example:file",
      "  type: file",
      "  file-path: first.txt",
      '  file-mode: "0400"',
      "- resource: urn:example:collision",
      "  type: file",
      "  file-path: existing.txt",
    ].join("\n");
    const root = path.join(tempDir, "keycard-auth");
    fs.mkdirSync(root);
    fs.writeFileSync(path.join(root, "existing.txt"), "existing-file");
    const file = path.join(root, "first.txt");
    const linked = path.join(tempDir, "linked.txt");
    vi.mocked(core.info).mockImplementation((message) => {
      if (message === `wrote credential to ${file}`) fs.linkSync(file, linked);
    });
    mockTokenResponses();

    await import("./main");
    await vi.waitFor(() => expect(core.warning).toHaveBeenCalledWith(expect.stringContaining("EEXIST")));
    expect(core.setFailed).not.toHaveBeenCalled();
    expect(fs.existsSync(file)).toBe(false);
    expect(fs.readFileSync(linked)).toEqual(Buffer.alloc("ACCESS_TOKEN".length));
  });

  it.each(["false", "true"])("with allow-failure=%j reports both failures when rollback fails", async (allowFailure) => {
    values["allow-failure"] = allowFailure;
    vi.mocked(core.exportVariable).mockImplementationOnce(() => {
      fs.unlinkSync(envFile);
      throw new Error("Simulated credential export failure");
    });
    mockTokenResponses();

    await import("./main");
    await vi.waitFor(() => expect(core.setFailed).toHaveBeenCalledWith(
      expect.stringMatching(/Simulated credential export failure\nCould not roll back credential application:.*ENOENT/),
    ));
    expect(core.warning).not.toHaveBeenCalled();
  });

  it("writes file-only credentials when GITHUB_ENV is unset", async () => {
    vi.stubEnv("GITHUB_ENV", undefined);
    values.credentials = "- resource: urn:example:file\n  type: file\n  file-path: first.txt";
    mockTokenResponses();

    await import("./main");
    await vi.waitFor(() => expect(core.info).toHaveBeenCalledWith("Successfully fetched 1 credential(s)."));
    expect(core.setFailed).not.toHaveBeenCalled();
    expect(fs.readFileSync(path.join(tempDir, "keycard-auth", "first.txt"), "utf8")).toBe("ACCESS_TOKEN");
  });

  it("rolls back files rather than emitting an irreversible env export when GITHUB_ENV is unset", async () => {
    vi.stubEnv("GITHUB_ENV", undefined);
    values["allow-failure"] = "true";
    values.credentials = [
      "- resource: urn:example:file",
      "  type: file",
      "  file-path: first.txt",
      "- resource: urn:example:env",
      "  type: env",
      "  env-name: TEST_CREDENTIAL",
    ].join("\n");
    mockTokenResponses();

    await import("./main");
    await vi.waitFor(() => expect(core.warning).toHaveBeenCalledWith(expect.stringContaining("GITHUB_ENV is not set")));
    expect(core.setFailed).not.toHaveBeenCalled();
    expect(core.exportVariable).not.toHaveBeenCalled();
    expect(fs.readdirSync(path.join(tempDir, "keycard-auth"))).toEqual([]);
  });
});

function mockTokenResponses(): void {
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const failed = String(init?.body).includes("urn%3Aexample%3Afailure");
    const body = url.endsWith("/.well-known/oauth-authorization-server")
      ? { token_endpoint: "https://zone.keycard.cloud/oauth/2/token" }
      : failed ? { error: "invalid_client" } : { access_token: "ACCESS_TOKEN" };
    return {
      ok: !failed,
      status: failed ? 401 : 200,
      json: async () => body,
      text: async () => JSON.stringify(body),
    };
  }));
}
