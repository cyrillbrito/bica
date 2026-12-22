import { readdir, realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

import type { ProjectSuggestions } from '@bica/shared/protocol';
import { listProjects } from './projects';

// Where people keep code. Only these are searched: a walk of the whole home
// is slow, and on a Mac a look into Documents or Desktop asks for permission.
const CODE_FOLDERS = new Set([
  'code',
  'dev',
  'developer',
  'development',
  'git',
  'github',
  'projects',
  'repos',
  'source',
  'src',
  'work',
  'workspace',
  'workspaces',
]);
const SHOWN = 5;

async function folders(path: string) {
  const entries = await readdir(path, { withFileTypes: true }).catch(() => []);
  return entries
    .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
    .map((e) => ({ name: e.name, path: join(path, e.name) }));
}

/** When the repo last had a commit or a checkout; undefined for no repo. */
async function usedAt(path: string) {
  // A worktree's `.git` is a file, and its repo is listed on its own.
  const git = await stat(join(path, '.git')).catch(() => undefined);
  if (!git?.isDirectory()) return undefined;
  const log = await stat(join(path, '.git/logs/HEAD')).catch(() => git);
  return log.mtimeMs;
}

/**
 * Repos in the usual code folders that aren't projects yet, for the setup.
 * Looks one folder deeper where there's no repo, for `~/code/<owner>/<repo>`.
 */
export async function suggestProjects(): Promise<ProjectSuggestions> {
  // Projects are saved by their real path, so these compare.
  const home = await realpath(process.env.HOME || homedir());
  const roots = (await folders(home)).filter((f) =>
    CODE_FOLDERS.has(f.name.toLowerCase()),
  );
  const added = new Set((await listProjects()).map((p) => p.path));
  const found: (ProjectSuggestions['repos'][number] & { root: string })[] = [];
  const look = async (
    folder: { name: string; path: string },
    root: string,
    deeper: boolean,
  ): Promise<void> => {
    const at = await usedAt(folder.path);
    if (at !== undefined) found.push({ ...folder, usedAt: at, root });
    else if (deeper)
      await Promise.all(
        (await folders(folder.path)).map((f) => look(f, root, false)),
      );
  };
  await Promise.all(
    roots.map(async (root) =>
      Promise.all(
        (await folders(root.path)).map((f) => look(f, root.path, true)),
      ),
    ),
  );
  found.sort((a, b) => b.usedAt - a.usedAt);
  return {
    repos: found
      .filter((r) => !added.has(r.path))
      .slice(0, SHOWN)
      .map(({ root: _root, ...repo }) => repo),
    codeFolder: found[0]?.root ?? roots[0]?.path ?? join(home, 'code'),
  };
}
