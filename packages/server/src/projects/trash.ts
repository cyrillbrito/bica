// Deleting a worktree's cloned `node_modules` takes seconds; a rename into
// the trash takes none, and the files go after, off the request.
import { mkdir, readdir, rename, rm } from 'node:fs/promises';
import { basename, join } from 'node:path';

import { dataPath } from '../storage';

function trash() {
  return dataPath('trash');
}

/**
 * Moves `path` out of sight and deletes it in the background. False when it
 * can't be moved, as from another disk: delete it the slow way then.
 */
export async function moveToTrash(path: string) {
  const to = join(trash(), `${basename(path)}-${Date.now().toString(36)}`);
  try {
    await mkdir(trash(), { recursive: true });
    await rename(path, to);
  } catch {
    return false;
  }
  void drop(to);
  return true;
}

/** Deletes what a stop left in the trash; at start. */
export async function emptyTrash() {
  const left = await readdir(trash()).catch(() => []);
  for (const name of left) await drop(join(trash(), name));
}

async function drop(path: string) {
  await rm(path, { recursive: true, force: true }).catch((e) =>
    console.warn(`Deleting ${path} failed:`, e),
  );
}
