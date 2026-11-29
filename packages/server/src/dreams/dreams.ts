import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { Bot, Project } from '@bica/shared/protocol';
import { isOwnProject } from '@bica/shared/projects';
import * as git from '../git/commands';
import { context } from '../harness';
import { listBots } from '../bots/store';
import { listProjects } from '../projects/projects';
import { archiveWithWorktree, createWorktree } from '../projects/worktrees';
import { createSession, type NewSession } from '../sessions/create';
import { readSession } from '../sessions/read';
import { getConversation, listSessions } from '../sessions/store';
import { settings } from '../settings';
import { dataPath, jsonFile } from '../storage';
import { localDate, writeDigest } from './digest';
import { projectPrompt } from './prompts';

// Dreams: every night, Bica goes back over recent sessions and improves what
// agents are given. A dream is one pass for one target, a project, a bot,
// or the user, run as a session of the Dream agent (agent.ts). It reads a
// digest of the target's sessions since its last dream (digest.ts) and its
// earlier dream logs, and leaves a log of its own in
// `<data>/dreams/<target>/<night>.md`.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
// A first dream looks back a day; a target quiet for long, a week at most.
const FIRST_WINDOW = DAY;
const MAX_WINDOW = 7 * DAY;
// A night missed while the Mac slept runs when it wakes, but not in the
// afternoon, in the middle of the day's work.
const CATCH_UP = 12 * HOUR;
// A dream that hasn't ended by then is left running, so the rest of the
// night isn't held up.
const MAX_DREAM = 2 * HOUR;

/** `project:<id>`, `bot:<id>`, or `user`. */
type TargetKey = string;

// A commit a project's dream made, followed until it is merged or dropped.
type DreamCommit = { hash: string; subject: string; night: string };

type State = {
  // When the last night started, ISO.
  lastNight: string | null;
  targets: Record<
    TargetKey,
    // `since`: where the next dream's window starts, ISO.
    { since: string; commits?: DreamCommit[] }
  >;
};

const state = jsonFile<State>('dreams/state.json', {
  initial: () => ({ lastNight: null, targets: {} }),
});

/** Checks every minute whether tonight's dreams are due. */
export function startDreams() {
  Bun.cron('* * * * *', () => (isDue(Date.now()) ? runNight() : undefined));
}

/**
 * Due when dreaming is on, the latest `dreamTime` passed less than
 * CATCH_UP ago, and no night has started since.
 */
function isDue(now: number) {
  const { dreams, dreamTime } = settings();
  if (!dreams) return false;
  const [hours, minutes] = dreamTime.split(':').map(Number);
  const at = new Date(now);
  at.setHours(hours!, minutes!, 0, 0);
  if (at.getTime() > now) at.setDate(at.getDate() - 1);
  const last = state.read().lastNight;
  return (
    now - at.getTime() < CATCH_UP && (!last || Date.parse(last) < at.getTime())
  );
}

let running = false;

/**
 * One night: each project's dream, then each bot's, then the user's, one at
 * a time. `now` is a parameter so tests can move time forward. Never
 * throws: a failed dream keeps its window for the next night.
 */
export async function runNight(now = Date.now()) {
  if (running) return;
  running = true;
  try {
    await state.update((s) => {
      s.lastNight = new Date(now).toISOString();
    });
    for (const p of (await listProjects()).filter(isOwnProject))
      await safely(`project:${p.id}`, () => projectDream(p, now));
    for (const b of listBots())
      await safely(`bot:${b.id}`, () => botDream(b, now));
    await safely('user', () => userDream(now));
  } catch (error) {
    console.error('[dreams]', error);
  } finally {
    running = false;
  }
}

async function safely(key: TargetKey, dream: () => Promise<void>) {
  await dream().catch((error) => console.error('[dreams]', key, error));
}

/** Where a target's window starts: its last finished dream, within limits. */
function windowStart(key: TargetKey, now: number) {
  const since = state.read().targets[key]?.since;
  return Math.max(
    since ? Date.parse(since) : now - FIRST_WINDOW,
    now - MAX_WINDOW,
  );
}

function dreamFolder(key: TargetKey) {
  return dataPath('dreams', key);
}

/**
 * The target's earlier logs for the prompt: the last 7 whole, older ones
 * by path.
 */
async function earlierLogs(key: TargetKey, night: string) {
  const folder = dreamFolder(key);
  const names = (await readdir(folder).catch(() => []))
    .filter((n) => /^\d{4}-\d{2}-\d{2}\.md$/.test(n) && n !== `${night}.md`)
    .sort();
  const recent = names.slice(-7);
  const older = names.slice(0, -7);
  const blocks = await Promise.all(
    recent.map(
      async (n) =>
        `<log path="${join(folder, n)}">\n${(await readFile(join(folder, n), 'utf8')).trim()}\n</log>`,
    ),
  );
  if (older.length)
    blocks.unshift(
      `Older logs: ${older.map((n) => `\`${join(folder, n)}\``).join(', ')}`,
    );
  return blocks.join('\n\n');
}

type DreamStart = Pick<NewSession, 'projectId' | 'cwd' | 'prompt' | 'title'>;

/**
 * Runs one dream session and waits for it. Its reply, or null when it
 * failed or ran too long, so its target keeps its window.
 */
async function dream(key: TargetKey, night: string, start: DreamStart) {
  const { id } = await createSession({
    ...start,
    requestId: `dream:${key}:${night}`,
    agent: 'dream',
    dream: { target: key, night },
  });
  const conversation = await getConversation(id);
  const ended = await Promise.race([
    conversation.waitForIdle(context).then(() => true),
    Bun.sleep(MAX_DREAM).then(() => false),
  ]);
  if (!ended) {
    console.warn(`[dreams] ${key}: session ${id} still runs, left as it is`);
    return null;
  }
  const s = await readSession(id);
  if ((s.status !== 'idle' && s.status !== 'done') || !s.reply) return null;
  return {
    id,
    reply: s.reply,
    quiet: /^nothing new\.?$/i.test(s.reply.trim()),
  };
}

/** The dream ended: the next window starts at this night. */
async function finished(key: TargetKey, now: number, commits?: DreamCommit[]) {
  await state.update((s) => {
    s.targets[key] = {
      since: new Date(now).toISOString(),
      ...(commits?.length && { commits }),
    };
  });
}

// ---------- projects ----------

/**
 * A project's dream: proposals in its standing `dream` worktree, one commit
 * per finding, which the user merges or drops. An unmerged worktree from an
 * earlier night is reused, so proposals never pile up as branches.
 */
async function projectDream(project: Project, now: number) {
  if (!project.git) return;
  const key = `project:${project.id}`;
  const since = windowStart(key, now);
  const sessions = (await listSessions()).filter(
    (s) =>
      s.projectId === project.id && s.agent !== 'dream' && s.updatedAt >= since,
  );
  if (!sessions.length) return;
  const night = localDate(now);
  const digest = join(dreamFolder(key), `${night}.digest.md`);
  if (!(await writeDigest(digest, project.name, sessions, since, now))) return;

  const bases = await defaultBranches(project);
  const existing = project.workspaces.find(
    (w) => !w.main && /^dream(-\d+)?$/.test(w.branch ?? ''),
  );
  const earlier = state.read().targets[key]?.commits ?? [];
  const verdicts = await Promise.all(
    earlier.map(async (c) => ({
      c,
      verdict: await outcome(project, bases, existing?.path, c),
    })),
  );
  const cwd =
    existing?.path ?? (await createWorktree(project.id, 'dream')).path;
  const branch = (await git.currentBranch(cwd)) ?? 'dream';

  const ran = await dream(key, night, {
    projectId: project.id,
    cwd,
    title: `Dream: ${project.name}`,
    prompt: projectPrompt({
      name: project.name,
      night,
      digest,
      log: join(dreamFolder(key), `${night}.md`),
      logs: await earlierLogs(key, night),
      branch,
      base: bases[0] ?? 'HEAD',
      outcomes: verdicts.map(
        ({ c, verdict }) =>
          `${c.hash.slice(0, 7)} "${c.subject}" (${c.night}): ${verdict}`,
      ),
    }),
  });
  if (!ran) return;
  // Accepted ones were reported once; the rest are still on the branch.
  const decided = new Set(
    verdicts.filter((v) => v.verdict !== 'pending').map((v) => v.c.hash),
  );
  const known = new Map(earlier.map((c) => [c.hash, c.night]));
  const commits = bases.length
    ? (await git.commitsNotIn(cwd, bases))
        .filter((c) => !decided.has(c.hash))
        .map((c) => ({ ...c, night: known.get(c.hash) ?? night }))
    : [];
  await finished(key, now, commits);
  // Its worktree goes too, unless it holds commits or another session.
  if (ran.quiet) await archiveWithWorktree(ran.id, true);
}

/** The default branch's names, remote first, as far as they exist. */
async function defaultBranches(project: Project) {
  const remote = await git.originDefault(project.path);
  const local = remote?.replace(/^origin\//, '');
  const main = project.workspaces.find((w) => w.main)?.branch;
  const names = [remote];
  for (const b of [local, main])
    if (b && (await git.hasBranch(project.path, b))) names.push(b);
  return [...new Set(names.filter((b): b is string => !!b))];
}

/**
 * What became of an earlier dream commit: merged into the default branch
 * (by its history, or a squash or cherry-pick that kept its subject), still
 * on the dream branch, or gone without a merge.
 */
async function outcome(
  project: Project,
  bases: string[],
  worktree: string | undefined,
  c: DreamCommit,
) {
  for (const base of bases) {
    if (await git.isAncestor(project.path, c.hash, base)) return 'accepted';
    const messages = await git.commitMessages(project.path, base, 300);
    if (c.subject && messages.some((m) => m.includes(c.subject)))
      return 'accepted';
  }
  if (worktree && (await git.isAncestor(worktree, c.hash, 'HEAD')))
    return 'pending';
  return 'rejected';
}

// ---------- bots and the user ----------

// The bot's dream (memory edits committed in its home) and the user's
// (proposals for ~/.bica from the week's dream logs) come next; until then
// their targets get no dream.
async function botDream(_bot: Bot, _now: number) {}

async function userDream(_now: number) {}
