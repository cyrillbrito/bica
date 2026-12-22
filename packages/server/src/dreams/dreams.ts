import {
  appendFile,
  cp,
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
} from 'node:fs/promises';
import { join } from 'node:path';

import { LiveDoc, type ConversationId } from '@earendil-works/pi-durable';

import type { Bot, Project } from '@bica/shared/protocol';
import { CHATS_ID, isOwnProject } from '@bica/shared/projects';
import * as git from '../git/commands';
import { context, getHarness } from '../harness';
import { listBots } from '../bots/store';
import { listProjects } from '../projects/projects';
import { createSession, type NewSession } from '../create-session';
import { compactIfLong } from '../sessions/housekeeping';
import { archive } from '../sessions/meta';
import { tell } from '../sessions/prompts';
import { readSession } from '../sessions/read';
import { editSession, getConversation, listSessions } from '../sessions/store';
import { settings } from '../settings';
import { track } from '../telemetry/telemetry';
import { BICA_HOME, dataPath, jsonFile } from '../storage';
import { DREAM_NOTE, localDate, writeDigest } from './digest';
import { collect, pastProposals, recheck } from './proposals';
import { botPrompt, projectPrompt, userPrompt } from './prompts';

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

type State = {
  // When the last night started, ISO.
  lastNight: string | null;
  targets: Record<
    TargetKey,
    // `since`: where the next dream's window starts, ISO. The user's dream
    // has no window: its `since` is the newest dream log it read.
    { since: string }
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
 * Runs one dream session and waits for it. Null when it still runs after
 * too long; a null reply when it failed. Either way its target keeps its
 * window.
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
  const target_kind = targetKind(key);
  if (!ended) {
    console.warn(`[dreams] ${key}: session ${id} still runs, left as it is`);
    track('dream_end', { target_kind, outcome: 'timed_out' });
    return null;
  }
  const s = await readSession(id);
  const live = await (
    await getHarness()
  ).snapshot(LiveDoc, conversation.id, context);
  // One the user stopped has said something too, but didn't finish.
  const reply = live?.runFailure ? null : s.reply || null;
  track('dream_end', { target_kind, outcome: reply ? 'done' : 'failed' });
  return { id, reply };
}

/** What a target key, such as `project:<id>`, dreams about. */
function targetKind(key: TargetKey) {
  return key.startsWith('project:')
    ? 'project'
    : key.startsWith('bot:')
      ? 'bot'
      : 'user';
}

/** The dream ended: the next window starts at `at`. */
async function finished(key: TargetKey, at: number) {
  await state.update((s) => {
    s.targets[key] = { since: new Date(at).toISOString() };
  });
}

// ---------- projects ----------

/**
 * A project's dream: one commit per finding in a private copy of the
 * default branch inside the dream's folder, which never shows as a
 * worktree or branch. Bica turns the commits into proposals and removes
 * the copy.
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
  const base = await defaultBranch(project);
  if (!base) return;
  const night = localDate(now);
  const digest = join(dreamFolder(key), `${night}.digest.md`);
  if (!(await writeDigest(digest, project.name, sessions, since, now))) return;

  // Pending proposals that no longer apply are set aside first, so the
  // dream may propose them afresh.
  await recheck(key);
  const copy = join(dreamFolder(key), 'checkout');
  await rm(copy, { recursive: true, force: true });
  const start = await git.detachedCopy(project.path, copy, base);
  const log = join(dreamFolder(key), `${night}.md`);
  const ran = await dream(key, night, {
    projectId: project.id,
    cwd: copy,
    title: `Dream: ${project.name}`,
    prompt: projectPrompt({
      name: project.name,
      night,
      digest,
      log,
      logs: await earlierLogs(key, night),
      base,
      proposals: pastProposals(key),
    }),
  });
  // Still running: its copy stays until the next night replaces it.
  if (!ran) return;
  if (ran.reply) {
    await collect(copy, start, {
      target: key,
      night,
      session: ran.id,
      log,
      base,
    });
    await finished(key, now);
    await archive([ran.id]);
  }
  await rm(copy, { recursive: true, force: true });
}

/**
 * The branch proposals apply to: the local copy of origin's default branch,
 * or with no origin, the branch the main folder is on.
 */
async function defaultBranch(project: Project) {
  const tracked = await git.originDefault(project.path);
  const local = tracked?.replace(/^origin\//, '');
  if (local && (await git.hasBranch(project.path, local))) return local;
  return tracked ?? project.workspaces.find((w) => w.main)?.branch ?? null;
}

// ---------- bots ----------

// As bots/copies.ts cuts the index it loads.
const MEMORY_CAP = 8_000;

/**
 * A bot's dream: edits to its memory files in its home, which is made a git
 * repo if it isn't in one, so every night can be undone. Bica commits the
 * edits, or reverts them when they break a guard, then tells the bot.
 */
async function botDream(bot: Bot, now: number) {
  const key = `bot:${bot.id}`;
  const since = windowStart(key, now);
  const all = await listSessions();
  const sessions = all.filter(
    (s) =>
      (s.bot === bot.id || s.projectId === bot.id) &&
      s.agent !== 'dream' &&
      s.updatedAt >= since,
  );
  if (!sessions.length) return;
  const night = localDate(now);
  const digest = join(dreamFolder(key), `${night}.digest.md`);
  if (!(await writeDigest(digest, bot.name, sessions, since, now))) return;

  const home = bot.homePath;
  await mkdir(home, { recursive: true });
  if (!(await git.isInsideRepo(home))) {
    await git.initRepo(home);
    await git.commitFolder(home, 'chore: memory before the first dream');
  }
  // So the dream's commit holds only the dream's edits.
  await git.commitFolder(home, 'chore: edits before the dream');
  const before = await memorySize(home);

  const log = join(dreamFolder(key), `${night}.md`);
  const ran = await dream(key, night, {
    projectId: bot.id,
    cwd: home,
    title: `Dream: ${bot.name}`,
    prompt: botPrompt({
      name: bot.name,
      night,
      digest,
      log,
      logs: await earlierLogs(key, night),
      home,
      workspace: bot.workspace,
      cap: MEMORY_CAP,
    }),
  });
  if (!ran?.reply) return;

  const after = await memorySize(home);
  const broken =
    after.index > MEMORY_CAP
      ? `MEMORY.md grew to ${after.index} characters, over the ${MEMORY_CAP} cap`
      : after.total < before.total / 2
        ? `the memory files shrank from ${before.total} to ${after.total} characters, more than half`
        : null;
  const target = all.find((s) => s.bot === bot.id && !s.archivedAt);
  // Edits are committed even after "Nothing new": the next night would take
  // them for the user's own.
  if (broken) {
    await git.discardFolder(home);
    await appendFile(
      log,
      `\n## Undone by Bica\n\nAll of tonight's edits: ${broken}.\n`,
    );
  } else if (await git.commitFolder(home, `Dream, ${night}\n\n${ran.reply}`)) {
    const sha = (await git.head(home))?.slice(0, 7);
    if (target) {
      // The next prompt loads the new MEMORY.md, as after a compaction.
      await editSession(Number(target.id) as ConversationId, (m) => {
        m.copiesStale = true;
      });
      await compactIfLong(target.id);
      await tell(
        target.id,
        `${DREAM_NOTE} went over your recent sessions and edited your memory files, committed in your home as ${sha}. Its report:\n\n${ran.reply}`,
      );
    }
  }
  if (broken && target)
    await tell(
      target.id,
      `${DREAM_NOTE} about your memory was undone: ${broken}. Its log: \`${log}\`.`,
    );
  await finished(key, now);
  await archive([ran.id]);
}

/** The characters of MEMORY.md, and of every memory file in the home. */
async function memorySize(home: string) {
  let total = 0;
  let index = 0;
  for await (const path of new Bun.Glob('**/*.md').scan({ cwd: home })) {
    if (path === 'AGENTS.md' || path === 'SOUL.md') continue;
    const size = (await readFile(join(home, path), 'utf8')).length;
    total += size;
    if (path === 'MEMORY.md') index = size;
  }
  return { index, total };
}

// ---------- the user ----------

// The user's dream needs findings from more than one place, and more than
// one night, to look across.
const MIN_LOGS = 3;
const MIN_TARGETS = 2;
const MIN_NIGHTS = 2;

/**
 * The user's dream: proposals for `~/.bica`, from the past week's dream
 * logs alone, never transcripts. It edits a copy of `AGENTS.md` and the
 * skills in a throwaway repo, so its commits become proposals like a
 * project's, whether or not `~/.bica` is in git.
 */
async function userDream(now: number) {
  const key = 'user';
  const logs = await weekOfLogs(now);
  const last = state.read().targets[key]?.since;
  if (
    logs.length < MIN_LOGS ||
    new Set(logs.map((l) => l.target)).size < MIN_TARGETS ||
    new Set(logs.map((l) => l.night)).size < MIN_NIGHTS ||
    !logs.some((l) => !last || l.written > Date.parse(last))
  )
    return;
  const night = localDate(now);
  await recheck(key);
  const copy = join(dreamFolder(key), 'checkout');
  await rm(copy, { recursive: true, force: true });
  await mkdir(copy, { recursive: true });
  const instructions = join(BICA_HOME, 'AGENTS.md');
  await cp(instructions, join(copy, 'AGENTS.md')).catch(() => {});
  // A skill installed as a clone keeps its own .git out of the copy.
  await cp(join(BICA_HOME, 'skills'), join(copy, 'skills'), {
    recursive: true,
    filter: (path) => !path.split('/').includes('.git'),
  }).catch(() => {});
  await git.initRepo(copy);
  await git.commitFolder(copy, 'Before the dream');
  const start = (await git.head(copy))!;
  const skills = (
    await readdir(join(copy, 'skills'), { withFileTypes: true }).catch(() => [])
  )
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
  const log = join(dreamFolder(key), `${night}.md`);
  const ran = await dream(key, night, {
    projectId: CHATS_ID,
    cwd: copy,
    title: 'Dream: you',
    prompt: userPrompt({
      night,
      log,
      logs: (
        await Promise.all(
          logs.map(
            async (l) =>
              `<log target="${l.target}" path="${l.path}">\n${(await readFile(l.path, 'utf8')).trim()}\n</log>`,
          ),
        )
      ).join('\n\n'),
      earlier: await earlierLogs(key, night),
      instructions: (
        await readFile(join(copy, 'AGENTS.md'), 'utf8').catch(() => '')
      ).trim(),
      skills,
      proposals: pastProposals(key),
    }),
  });
  if (!ran) return;
  if (ran.reply) {
    await collect(copy, start, { target: key, night, session: ran.id, log });
    // The newest log read, not the night: project logs are written after
    // the night starts, and would count as new again tomorrow.
    await finished(key, Math.max(...logs.map((l) => l.written)));
    await archive([ran.id]);
  }
  await rm(copy, { recursive: true, force: true });
}

/** Every project's and bot's dream log of the past 7 days. */
async function weekOfLogs(now: number) {
  const from = localDate(now - 7 * DAY);
  const root = dataPath('dreams');
  const logs: {
    target: string;
    path: string;
    night: string;
    written: number;
  }[] = [];
  for (const target of await readdir(root).catch(() => [])) {
    if (target === 'user' || target.endsWith('.json')) continue;
    for (const name of await readdir(join(root, target)).catch(() => [])) {
      if (!/^\d{4}-\d{2}-\d{2}\.md$/.test(name) || name < `${from}.md`)
        continue;
      const path = join(root, target, name);
      // Whole milliseconds, as `since` keeps them.
      logs.push({
        target,
        path,
        night: name.slice(0, 10),
        written: Math.floor((await stat(path)).mtimeMs),
      });
    }
  }
  return logs;
}
