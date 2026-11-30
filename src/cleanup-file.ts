import * as fs from "fs";
import * as path from "path";

/**
 * Zero-overwrite and unlink a credential file.
 *
 * H3/M1/M3 mitigations:
 *   - Path must be under the credentials root; otherwise refuse.
 *   - Open with O_NOFOLLOW so a swapped-in symlink causes ELOOP
 *     rather than overwriting the symlink target.
 *   - Read the size from the open fd (fstat), not from a separate
 *     statSync that races against the open.
 * M2 mitigation: rollback reuses its own open fd even for read-only files.
 */
export function cleanupFile(filePath: string, root: string, createdFd?: number): void {
  const resolved = path.resolve(filePath);
  const rootWithSep = root.endsWith(path.sep) ? root : root + path.sep;
  if (resolved !== root && !resolved.startsWith(rootWithSep)) {
    throw new Error(`refusing to clean path outside credentials root: ${resolved}`);
  }

  let fd: number;
  try {
    fd = createdFd ?? fs.openSync(
      resolved,
      fs.constants.O_RDWR | fs.constants.O_NOFOLLOW,
    );
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return; // already gone
    if (code === "ELOOP") {
      // Unlink a symlink without following it.
      try {
        fs.unlinkSync(resolved);
      } catch {
        // best effort
      }
      return;
    }
    throw err;
  }

  try {
    const size = fs.fstatSync(fd).size;
    if (size > 0) {
      fs.writeSync(fd, Buffer.alloc(size, 0), 0, size, 0);
      fs.fsyncSync(fd);
    }
  } finally {
    if (createdFd === undefined) fs.closeSync(fd);
  }
  fs.unlinkSync(resolved);
}
