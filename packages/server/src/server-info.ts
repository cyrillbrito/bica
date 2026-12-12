import { $ } from 'bun';
import { platform } from 'node:os';
import { join } from 'node:path';

import type { BuildCommit, ServerInfo } from '@bica/shared/protocol';
import { commitsSince, hasTrackedChanges, recentCommits } from './git/commands';
import { DATA_DIR } from './storage';

/** What the entry that starts the server knows of the code it runs. */
export interface BuildInfo {
  runs: ServerInfo['runs'];
  /** Read at build time for the binary; the others read it at start. */
  commit?: BuildCommit;
  /** The repo the code came from, to count the commits it gained since. */
  source?: string;
}

const REPO = join(import.meta.dir, '../../..');
const startedAt = Date.now();
let build: BuildInfo = { runs: 'dev' };
let commit: Promise<BuildCommit | undefined> = Promise.resolve(undefined);
let port = 0;

/** Called once by serve(), when the port is taken. */
export function setServerInfo(listening: number, info?: BuildInfo) {
  port = listening;
  build = info ?? { runs: 'dev' };
  // The binary's own folder is virtual; only a run from the repo can read it.
  if (build.runs !== 'binary') build = { ...build, source: REPO };
  commit =
    build.runs === 'binary'
      ? Promise.resolve(build.commit)
      : readCommit(REPO).catch(() => undefined);
}

export function buildRuns() {
  return build.runs;
}

/** The commit as telemetry's release: its hash, with `-dirty` for uncommitted changes. */
export async function buildRelease() {
  const from = await commit;
  return from ? `${from.hash}${from.dirty ? '-dirty' : ''}` : null;
}

export async function serverInfo(): Promise<ServerInfo> {
  const [from, launchd] = await Promise.all([commit, launchdJob()]);
  const behind =
    from && build.source
      ? ((await commitsSince(build.source, from.hash)) ?? undefined)
      : undefined;
  return {
    runs: build.runs,
    commit: from,
    behind,
    launchd,
    port,
    pid: process.pid,
    dataDir: DATA_DIR,
    startedAt,
  };
}

/**
 * `GET /health`: lets the native apps' server picker tell a Bica server from
 * another site at the same address. It names no paths or processes, since
 * it needs no host check. `macOverlay` says the page it serves draws its own
 * row for the Mac window buttons, so the Mac app hides its title bar only
 * for servers that do; an older one gets a normal title bar.
 */
export async function serveHealth() {
  const from = await commit;
  return Response.json(
    { app: 'bica', runs: build.runs, commit: from?.hash, macOverlay: true },
    { headers: { 'cache-control': 'no-store' } },
  );
}

/** The repo's newest commit, or undefined before the first one. */
export async function readCommit(
  dir: string,
): Promise<BuildCommit | undefined> {
  const [newest] = await recentCommits(dir, 1);
  if (!newest) return undefined;
  return {
    hash: newest.hash,
    subject: newest.subject,
    date: newest.time,
    dirty: await hasTrackedChanges(dir),
  };
}

// launchd sets no variable that names the job, so look for this process in
// its list.
async function launchdJob() {
  if (platform() !== 'darwin') return undefined;
  const out = await $`launchctl list`.quiet().nothrow();
  for (const line of out.stdout.toString().split('\n')) {
    const [pid, , label] = line.split('\t');
    if (Number(pid) === process.pid) return label;
  }
  return undefined;
}
