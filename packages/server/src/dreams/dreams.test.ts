import { afterAll, beforeAll, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { $ } from 'bun';
import type { Context } from '@earendil-works/pi-ai';
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux';

import { shows, startBica, type Bica, type Tab } from '../testing/bica';

let bica: Bica;
let runNight: (now?: number) => Promise<void>;
beforeAll(async () => {
  bica = await startBica();
  ({ runNight } = await import('./dreams'));
  bica.reply(...Array.from({ length: 50 }, () => route));
});
afterAll(() => bica?.stop());

function firstPrompt(context: Context) {
  const first = context.messages.find((m) => m.role === 'user')?.content;
  return typeof first === 'string' ? first : JSON.stringify(first ?? '');
}

// Dreams by project name: what the dream does in its folder, and its reply.
const dreams: Record<
  string,
  (prompt: string, cwd: string) => Promise<string> | string
> = {};
const prompts: Record<string, string[]> = {};

/** Work sessions reply "On it"; a dream answers as `dreams` says. */
async function route(context: Context) {
  const prompt = firstPrompt(context);
  const name =
    /^Dream for (\S+), night/.exec(prompt)?.[1] ??
    (prompt.startsWith('Dream about the user') ? 'user' : undefined);
  if (!name) return fauxAssistantMessage('On it');
  (prompts[name] ??= []).push(prompt);
  const cwd = /this folder is the `[^`]+` worktree/.test(prompt)
    ? dreamFolder(name)
    : '';
  return fauxAssistantMessage(
    (await dreams[name]?.(prompt, cwd)) ?? 'Nothing new',
  );
}

function dreamFolder(name: string) {
  return join(bica.root, `${name}-dream`);
}

/** A project with one commit, so it can have worktrees. */
async function project(tab: Tab, name: string) {
  const ref = await bica.project(tab, name);
  await writeFile(join(ref.cwd, 'AGENTS.md'), '# Rules\n\nUse npm.\n');
  await tab.request('git.commit', { ...ref, message: 'Start', all: true });
  return ref;
}

async function work(tab: Tab, projectId: string, prompt: string) {
  const { id } = await tab.request('session.create', {
    projectId,
    prompt,
    requestId: crypto.randomUUID(),
  });
  await tab
    .watch('sessions', {})
    .until((l) => l.some((s) => s.id === id && s.status !== 'running'));
}

async function dreamsOf(tab: Tab, projectId: string) {
  const list = await tab.watch('sessions', {}).until(() => true);
  return list.filter((s) => s.projectId === projectId && s.agent === 'dream');
}

test('a project with sessions since its last dream gets a dream in its dream worktree, reading a digest of those sessions; a quiet project gets none', async () => {
  const tab = await bica.connect();
  const shop = await project(tab, 'shop');
  const idle = await project(tab, 'idle');
  await work(tab, shop.projectId, 'No, use bun instead of npm here');
  dreams.shop = () => 'Proposed one change to AGENTS.md';

  await runNight();

  const [dream] = await dreamsOf(tab, shop.projectId);
  expect(dream?.cwd).toBe(dreamFolder('shop'));
  expect(dream?.archivedAt).toBeNull();
  const digest = /`([^`]+\.digest\.md)`/.exec(prompts.shop![0]!)![1]!;
  expect(await readFile(digest, 'utf8')).toContain(
    'No, use bun instead of npm here',
  );
  expect(await dreamsOf(tab, idle.projectId)).toEqual([]);
  expect(existsSync(dreamFolder('idle'))).toBe(false);
}, 20_000);

test('a dream that finds nothing goes to the archive with its empty worktree', async () => {
  const tab = await bica.connect();
  const cafe = await project(tab, 'cafe');
  await work(tab, cafe.projectId, 'Add a menu page');
  dreams.cafe = () => 'Nothing new';

  await runNight();

  const [dream] = await dreamsOf(tab, cafe.projectId);
  expect(dream?.archivedAt).toBeNumber();
  expect(existsSync(dreamFolder('cafe'))).toBe(false);
}, 20_000);

test("a dream's commits are proposals on its branch: later nights build on it while it waits, with one open report at a time, and start fresh from the default branch once it is all merged", async () => {
  const tab = await bica.connect();
  const bakery = await project(tab, 'bakery');
  await work(tab, bakery.projectId, 'Run the tests with bun test, not npm');
  dreams.bakery = async (_prompt, cwd) => {
    await writeFile(join(cwd, 'AGENTS.md'), '# Rules\n\nUse bun.\n');
    await $`git commit -qam "docs: say bun, not npm"`.cwd(cwd);
    return 'One commit: AGENTS.md says bun';
  };
  await runNight();

  await work(tab, bakery.projectId, 'Still on it');
  let seen = '';
  dreams.bakery = async (_prompt, cwd) => {
    seen = await readFile(join(cwd, 'AGENTS.md'), 'utf8');
    return 'Nothing new';
  };
  await runNight();
  expect(seen).toContain('Use bun.');
  // Even a quiet night keeps its report while a commit waits for review.
  const open = (await dreamsOf(tab, bakery.projectId)).filter(
    (s) => !s.archivedAt,
  );
  expect(open).toHaveLength(1);
  expect(open[0]!.createdAt).toBe(
    Math.max(
      ...(await dreamsOf(tab, bakery.projectId)).map((s) => s.createdAt),
    ),
  );
  expect(prompts.bakery![1]!).toMatch(
    /"docs: say bun, not npm" \([\d-]+\): pending/,
  );

  await $`git merge -q dream`.cwd(bakery.cwd);
  await writeFile(join(bakery.cwd, 'later.txt'), 'after the merge\n');
  await $`git add later.txt && git commit -qm "Later work"`.cwd(bakery.cwd);
  await work(tab, bakery.projectId, 'Thanks, bun works');
  let fresh = false;
  dreams.bakery = (_prompt, cwd) => {
    fresh = existsSync(join(cwd, 'later.txt'));
    return 'Nothing new';
  };
  await runNight();

  expect(prompts.bakery![2]!).toMatch(
    /"docs: say bun, not npm" \([\d-]+\): accepted/,
  );
  expect(fresh).toBe(true);
}, 20_000);

/** A dream log, as a dream of `target` would leave it on `night`. */
async function log(target: string, night: string, text: string) {
  const folder = join(bica.root, 'data/dreams', target);
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, `${night}.md`), text);
}

function daysAgo(days: number) {
  const d = new Date(Date.now() - days * 24 * 60 * 60_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

test('the user dream waits for findings from at least two places and two nights, reads only the dream logs, and stays open for approval', async () => {
  const tab = await bica.connect();
  dreams.user = () => '1. Shorter replies everywhere';
  await log('project:aaa', daysAgo(1), 'Replies too long in aaa');
  await log('project:aaa', daysAgo(2), 'Replies too long again in aaa');
  await log('project:aaa', daysAgo(3), 'Replies too long in aaa, third time');
  await runNight();
  expect(prompts.user).toBeUndefined();

  await log('project:ccc', daysAgo(5), 'Replies too long in ccc');
  await log('bot:ccc', daysAgo(5), 'Replies too long in bot ccc');
  await log('project:ddd', daysAgo(5), 'Replies too long in ddd');
  await rm(join(bica.root, 'data/dreams/project:aaa'), { recursive: true });
  await runNight();
  expect(prompts.user).toBeUndefined();

  await log('bot:bbb', daysAgo(1), 'Replies too long in bbb');
  await runNight();
  expect(prompts.user).toHaveLength(1);
  expect(prompts.user![0]).toContain('Replies too long in bbb');
  expect(prompts.user![0]).not.toContain('No, use bun instead of npm here');
  const list = await tab.watch('sessions', {}).until(() => true);
  const dream = list.find((s) => s.title === 'Dream: you');
  expect(dream?.archivedAt).toBeNull();

  // Nothing new since: no second dream.
  await runNight();
  expect(prompts.user).toHaveLength(1);
}, 20_000);

async function newBot(tab: Tab, name: string) {
  const workspace = join(bica.root, `${name}-repos`);
  await mkdir(workspace, { recursive: true });
  const id = await tab.request('bot.create', {
    name,
    color: 'plum',
    workspace,
  });
  const bots = await tab
    .watch('bots', {})
    .until((l) => l.some((b) => b.id === id));
  const session = await tab.request('bot.open', { id });
  return { ...bots.find((b) => b.id === id)!, session };
}

async function talk(tab: Tab, id: string, prompt: string) {
  await tab.request('session.submit', {
    id,
    prompt,
    requestId: crypto.randomUUID(),
  });
  await tab
    .watch('conversation', { id })
    .until((c) => shows(c, prompt) && shows(c, 'On it'));
  await tab
    .watch('sessions', {})
    .until((l) => l.some((s) => s.id === id && s.status !== 'running'));
}

test("a bot's dream edits its memory in a home that becomes a git repo, is committed, and the bot hears of it; one that blows the memory up is undone", async () => {
  const tab = await bica.connect();
  const dude = await newBot(tab, 'Dude');
  const home = dude.homePath;
  await writeFile(join(home, 'MEMORY.md'), '# Memory\n\n- Uses npm\n');
  await talk(tab, dude.session, 'I use bun now, not npm');
  dreams.Dude = async () => {
    await writeFile(join(home, 'MEMORY.md'), '# Memory\n\n- Uses bun\n');
    return 'MEMORY.md: npm is now bun';
  };
  await runNight();

  const commits = (await $`git log --format=%s`.cwd(home).text()).trim();
  expect(commits.split('\n')).toEqual([
    `Dream, ${daysAgo(0)}`,
    'chore: memory before the first dream',
  ]);
  await tab
    .watch('conversation', { id: dude.session })
    .until((c) => shows(c, 'MEMORY.md: npm is now bun'));

  await talk(tab, dude.session, 'Remember everything forever');
  dreams.Dude = async () => {
    await writeFile(join(home, 'MEMORY.md'), 'x'.repeat(9000));
    return 'MEMORY.md: remembered everything';
  };
  await runNight();

  // The last dream's report reached the bot, but it isn't evidence.
  const digest = await readFile(
    join(bica.root, 'data/dreams', `bot:${dude.id}`, `${daysAgo(0)}.digest.md`),
    'utf8',
  );
  expect(digest).toContain('Remember everything forever');
  expect(digest).not.toContain('npm is now bun');

  expect(await readFile(join(home, 'MEMORY.md'), 'utf8')).toBe(
    '# Memory\n\n- Uses bun\n',
  );
  expect((await $`git log --format=%s`.cwd(home).text()).trim()).toBe(commits);
  await tab
    .watch('conversation', { id: dude.session })
    .until((c) => shows(c, 'was undone: MEMORY.md grew to 9000 characters'));
}, 30_000);
