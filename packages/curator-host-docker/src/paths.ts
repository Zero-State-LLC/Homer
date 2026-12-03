/** Path rules shared by the host adapter and the content validator. */
import { isAbsolute } from "node:path";

const WINDOWS_DRIVE = /^\/mnt\/[a-z](\/|$)/i;

/**
 * Refuses a relative path, and a Windows drive mounted into WSL2, where file permissions and
 * symlinks are not reported exactly.
 */
export function requireLinuxPath(label: string, path: string): void {
  if (!isAbsolute(path)) throw new TypeError(`${label} must be an absolute path.`);
  if (WINDOWS_DRIVE.test(path)) {
    throw new TypeError(`${label} must be on the Linux file system, not a Windows drive.`);
  }
}
