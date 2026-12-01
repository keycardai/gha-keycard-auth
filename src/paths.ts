import * as fs from "fs";
import * as path from "path";

const MANIFEST_FILENAME = "cleanup-manifest.json";
const RESERVED_CREDENTIAL_FILENAMES = [MANIFEST_FILENAME] as const;

export function credentialsRootPath(): string {
  const runnerTemp = process.env.RUNNER_TEMP;
  if (!runnerTemp) {
    throw new Error(
      "RUNNER_TEMP is not set; this action must run on a GitHub Actions runner",
    );
  }
  return path.join(runnerTemp, "keycard-auth");
}

/**
 * Returns the directory under which all credential files MUST live.
 *
 * H3/M1 mitigation — credentials may only be written under a directory the
 * action itself creates inside RUNNER_TEMP. Workflow-supplied file paths are
 * validated against this root before any filesystem operation, and the post
 * step refuses to touch files outside it. This prevents a malicious
 * file-path from writing tokens to ~/.ssh/authorized_keys, /etc/hosts, the
 * actions cache, etc., and prevents a state-tampering intermediate step
 * from getting the post step to unlink arbitrary paths.
 */
export function credentialsRoot(): string {
  const root = credentialsRootPath();
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  // Ensure it actually has tight permissions even if mkdirSync ignored mode
  // (some filesystems / older Node versions). chmod is a no-op if already set.
  try {
    fs.chmodSync(root, 0o700);
  } catch {
    // Best effort.
  }
  return root;
}

/**
 * Normalize a resolved path for case-insensitive collision checks across all
 * platforms (macOS and Windows runners use case-insensitive filesystems).
 */
export function normalizePathForComparison(resolvedPath: string): string {
  return resolvedPath.toLowerCase();
}

/**
 * Return true when one resolved path is a prefix-directory of the other,
 * compared case-insensitively across all platforms.
 */
export function arePathsNested(pathA: string, pathB: string): boolean {
  const a = normalizePathForComparison(pathA);
  const b = normalizePathForComparison(pathB);
  return a.startsWith(b + path.sep) || b.startsWith(a + path.sep);
}

/**
 * Check path containment and reserved action paths lexically during input
 * parsing so configuration errors fail before allow-failure applies. Parsing
 * must not touch the filesystem, and the root may not exist yet, so this
 * cannot detect symlinks. Use resolveSafeCredentialPath when writing and
 * retain cleanup's own checks.
 */
export function resolveCredentialPath(filePath: string, root: string): string {
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(resolvedRoot, filePath);

  // After resolve(), the path must still be inside root.
  const rootWithSep = resolvedRoot.endsWith(path.sep)
    ? resolvedRoot
    : resolvedRoot + path.sep;
  if (resolved !== resolvedRoot && !resolved.startsWith(rootWithSep)) {
    throw new Error(
      `file-path escapes the credentials root: ${filePath} resolved to ${resolved}, must be under ${resolvedRoot}`,
    );
  }
  if (resolved === resolvedRoot) {
    throw new Error(`file-path must be a file within ${resolvedRoot}, not the root itself`);
  }
  const normalizedResolved = normalizePathForComparison(resolved);
  for (const reservedName of RESERVED_CREDENTIAL_FILENAMES) {
    const reservedPath = normalizePathForComparison(
      path.resolve(resolvedRoot, reservedName),
    );
    if (
      normalizedResolved === reservedPath ||
      normalizedResolved.startsWith(reservedPath + path.sep)
    ) {
      throw new Error(
        `file-path "${filePath}" resolves to reserved path "${reservedName}"`,
      );
    }
  }
  return resolved;
}

/**
 * Validate that the workflow-supplied filePath resolves to a location strictly
 * inside the credentials root. Returns the resolved absolute path on success.
 *
 * Rejects:
 *   - paths that escape the root via "../" components
 *   - paths whose parent components contain symlinks (TOCTOU defense)
 *   - paths exactly equal to the root itself
 *   - paths that resolve to action-managed files such as cleanup-manifest.json
 */
export function resolveSafeCredentialPath(filePath: string, root: string): string {
  const resolved = resolveCredentialPath(filePath, root);
  // Walk parent dirs from root -> leaf. Each existing component must NOT be a
  // symlink. This blocks an attacker who pre-populates a symlink inside root
  // (e.g. via a prior step) and races the action.
  const parent = path.dirname(resolved);
  let current = root;
  for (const segment of path.relative(root, parent).split(path.sep).filter(Boolean)) {
    current = path.join(current, segment);
    if (fs.existsSync(current)) {
      const stat = fs.lstatSync(current);
      if (stat.isSymbolicLink()) {
        throw new Error(
          `file-path traverses a symlink (${current}); refusing to write`,
        );
      }
    }
  }

  return resolved;
}

/**
 * Path within RUNNER_TEMP where the cleanup manifest is persisted between
 * main and post. We use a file (mode 0600) inside the credentials root rather
 * than core.saveState, so an intermediate step cannot tamper with cleanup
 * targets via $GITHUB_STATE.
 */
export function manifestPath(): string {
  return path.join(credentialsRoot(), MANIFEST_FILENAME);
}
