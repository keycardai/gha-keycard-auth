import * as core from "@actions/core";
import * as fs from "fs";
import { cleanupFile } from "./cleanup-file";
import { readCleanupState } from "./state";
import { credentialsRoot } from "./paths";

/**
 * Post-step cleanup. Exported for testing — main entry point invokes this at
 * the bottom of the file. We intentionally swallow errors and emit warnings
 * rather than failing the job: a post-step failure cannot un-export already-
 * applied credentials, and surfacing the failure as a job error would mask
 * the real result.
 */
export async function runCleanup(): Promise<void> {
  const { envNames, filePaths } = readCleanupState();
  const root = credentialsRoot();

  for (const name of envNames) {
    core.exportVariable(name, "");
    delete process.env[name];
  }

  let cleanedFiles = 0;
  for (const file of filePaths) {
    try {
      cleanupFile(file, root);
      cleanedFiles++;
    } catch (err) {
      core.warning(
        `failed to clean up ${file}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  // Remove the credentials root last (manifest file inclusive).
  try {
    fs.rmSync(root, { recursive: true, force: true });
  } catch (err) {
    core.warning(
      `failed to remove credentials root ${root}: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (envNames.length > 0 || cleanedFiles > 0) {
    core.info(
      `post: cleared ${envNames.length} env var(s), removed ${cleanedFiles} file(s)`,
    );
  }
}

// Top-level entry. Vitest imports this module to test the exported helpers
// without invoking the side-effecting entry point, because process.env.VITEST
// is set by the test runner.
if (!process.env.VITEST) {
  runCleanup().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    core.warning(`post cleanup failed: ${message}`);
  });
}
