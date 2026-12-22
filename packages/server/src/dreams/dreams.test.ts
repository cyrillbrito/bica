import { afterAll, beforeAll, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { $ } from 'bun';
import type { AssistantMessage, Context } from '@earendil-works/pi-ai';
import {
  fauxAssistantMessage,
  fauxText,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux';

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

type Reply = string | AssistantMessage;
// Dreams by project name: what the dream does in its folder, and its reply.
const dreams: Record<
  string,
  (prompt: string, cwd: string, signal?: AbortSignal) => Promise<Reply> | Reply
> = {};
const prompts: Record<string, string[]> = {};

/** Work sessions reply "On it"; a dream answers as `dreams` says. */
async function route(context: Context, options?: { signal?: AbortSignal }) {
  const prompt = firstPrompt(context);
  const name =
    /^Dream for (\S+), night/.exec(prompt)?.[1] ??
    (prompt.startsWith('Dream about the user') ? 'user' : undefined);
  if (!name) return fauxAssistantMessage('On it');
  (prompts[name] ??= []).push(prompt);
  // A project's or the user's dream works in a copy next to its log.
  const log = /Write the dream log to `([^`]+)`/.exec(prompt)![1]!;
  const cwd = join(dirname(log), 'checkout');
  const reply =
    (await dreams[name]?.(prompt, cwd, options?.signal)) ?? 'Nothing new';
  return typeof reply === 'string' ? fauxAssistantMessage(reply) : reply;
}

/** A project with one commit. */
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

/** The proposals waiting for `target`, read afresh. */
async function proposals(tab: Tab, target: string) {
  const list = await tab.watch('dreams', {}).until(() => true);
  return list.filter((p) => p.target === target);
}

async function commit(
  cwd: string,
  file: string,
  text: string,
  message: string,
) {
  await mkdir(dirname(join(cwd, file)), { recursive: true });
  await writeFile(join(cwd, file), text);
  await $`git add -A && git commit -q -m ${message}`.cwd(cwd);
}

test('a project with sessions since its last dream gets a dream in a private copy of its default branch, which leaves no worktree or branch behind; a quiet project gets none', async () => {
  const tab = await bica.connect();
  const shop = await project(tab, 'shop');
  const idle = await project(tab, 'idle');
  await work(tab, shop.projectId, 'No, use bun instead of npm here');
  let copy = '';
  let rules = '';
  dreams.shop = async (_prompt, cwd) => {
    copy = cwd;
    rules = await readFile(join(cwd, 'AGENTS.md'), 'utf8');
    return 'Nothing new';
  };

  await runNight();

  expect(rules).toContain('Use npm.');
  expect(existsSync(copy)).toBe(false);
  const [dream] = await dreamsOf(tab, shop.projectId);
  expect(dream?.archivedAt).toBeNumber();
  const digest = /`([^`]+\.digest\.md)`/.exec(prompts.shop![0]!)![1]!;
  expect(await readFile(digest, 'utf8')).toContain(
    'No, use bun instead of npm here',
  );
  expect(
    (await $`git worktree list`.cwd(shop.cwd).text()).trim().split('\n'),
  ).toHaveLength(1);
  expect(
    (await $`git branch --format=${'%(refname:short)'}`.cwd(shop.cwd).text())
      .trim()
      .split('\n'),
  ).toHaveLength(1);
  expect(await dreamsOf(tab, idle.projectId)).toEqual([]);
}, 20_000);

test('a dream the user stops proposes nothing, and the next night goes over the same sessions', async () => {
  const tab = await bica.connect();
  const { projectId } = await project(tab, 'smithy');
  await work(tab, projectId, 'Heat the iron');
  dreams.smithy = async (_prompt, copy) => {
    await commit(copy, 'AGENTS.md', 'Half a thought', 'docs: half');
    dreams.smithy = async (_prompt, _copy, signal) => {
      const [dream] = await dreamsOf(tab, projectId);
      void tab.request('session.stop', { id: dream!.id });
      return new Promise((resolve) =>
        signal!.addEventListener('abort', () => resolve('Too late')),
      );
    };
    return fauxAssistantMessage(
      [
        fauxText('Halfway there'),
        fauxToolCall('bash', { command: 'true', summary: 'Check' }),
      ],
      { stopReason: 'toolUse' },
    );
  };
  await runNight();
  expect(await proposals(tab, `project:${projectId}`)).toEqual([]);

  dreams.smithy = () => 'Nothing new';
  await runNight();
  expect(await dreamsOf(tab, projectId)).toHaveLength(2);
}, 20_000);

test("each commit of a project's dream is a proposal: Apply commits it alone in the main folder once its files are clean, and Dismiss tells the next dream it was rejected", async () => {
  const tab = await bica.connect();
  const bakery = await project(tab, 'bakery');
  const target = `project:${bakery.projectId}`;
  await work(tab, bakery.projectId, 'Run the tests with bun test, not npm');
  dreams.bakery = async (_prompt, cwd) => {
    await commit(
      cwd,
      'AGENTS.md',
      '# Rules\n\nUse bun.\n',
      'docs: say bun, not npm\n\nCorrected in session 12.',
    );
    // Builds on the commit before, so it joins that proposal.
    await commit(
      cwd,
      'AGENTS.md',
      '# Rules\n\nUse bun, never npm.\n',
      'docs: never npm',
    );
    await commit(
      cwd,
      'docs/tests.md',
      'Run bun test.\n',
      'docs: how to run the tests',
    );
    return '- docs: say bun, not npm\n- docs: how to run the tests';
  };
  await runNight();

  const waiting = await proposals(tab, target);
  expect(waiting).toHaveLength(2);
  const [bun, tests] = waiting;
  expect(bun).toMatchObject({
    message: 'docs: say bun, not npm',
    why: 'Corrected in session 12.',
    status: 'pending',
  });
  expect(bun!.patch).toContain('+Use bun, never npm.');
  expect(tests!.message).toBe('docs: how to run the tests');

  await writeFile(join(bakery.cwd, 'AGENTS.md'), '# Rules\n\nMine.\n');
  await writeFile(join(bakery.cwd, 'notes.txt'), 'unrelated\n');
  const refused = await tab.request('dream.apply', { id: bun!.id }).then(
    () => '',
    (e: Error) => e.message,
  );
  expect(refused).toBe('Uncommitted changes in AGENTS.md');
  await $`git checkout -- AGENTS.md`.cwd(bakery.cwd);
  await tab.request('dream.apply', { id: bun!.id });
  expect(await readFile(join(bakery.cwd, 'AGENTS.md'), 'utf8')).toBe(
    '# Rules\n\nUse bun, never npm.\n',
  );
  expect((await $`git log -1 --format=%B`.cwd(bakery.cwd).text()).trim()).toBe(
    'docs: say bun, not npm\n\nCorrected in session 12.',
  );
  expect(
    (
      await $`git show --name-only --format= HEAD`.cwd(bakery.cwd).text()
    ).trim(),
  ).toBe('AGENTS.md');
  await tab.request('dream.dismiss', { id: tests!.id });
  expect(await proposals(tab, target)).toEqual([]);

  await work(tab, bakery.projectId, 'Thanks, bun works');
  dreams.bakery = () => 'Nothing new';
  await runNight();
  expect(prompts.bakery![1]!).toMatch(
    /"docs: say bun, not npm" \([\d-]+\): accepted/,
  );
  expect(prompts.bakery![1]!).toMatch(
    /"docs: how to run the tests" \([\d-]+\): rejected/,
  );
}, 20_000);

test('a proposal the default branch moved past is conflicting, and the next dream may propose it afresh', async () => {
  const tab = await bica.connect();
  const cafe = await project(tab, 'cafe');
  const target = `project:${cafe.projectId}`;
  await work(tab, cafe.projectId, 'Use bun');
  dreams.cafe = async (_prompt, cwd) => {
    await commit(cwd, 'AGENTS.md', '# Rules\n\nUse bun.\n', 'docs: say bun');
    return '- docs: say bun';
  };
  await runNight();
  const [p] = await proposals(tab, target);
  expect(p?.status).toBe('pending');

  await commit(cafe.cwd, 'AGENTS.md', '# Rules\n\nUse pnpm.\n', 'Use pnpm');
  expect((await proposals(tab, target))[0]?.status).toBe('conflicting');
  const conflicting = await tab.request('dream.apply', { id: p!.id }).then(
    () => '',
    (e: Error) => e.message,
  );
  expect(conflicting).toContain('conflicting');

  await work(tab, cafe.projectId, 'Still bun, please');
  dreams.cafe = () => 'Nothing new';
  await runNight();
  expect(prompts.cafe![1]!).toMatch(
    /"docs: say bun" \([\d-]+\): no longer applies/,
  );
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

test("the user dream waits for findings from at least two places and two nights, reads only the dream logs, proposes changes to ~/.bica, and doesn't run again on the same logs", async () => {
  const tab = await bica.connect();
  const home = join(bica.root, 'home/.bica');
  await mkdir(home, { recursive: true });
  await writeFile(join(home, 'AGENTS.md'), '# Me\n\nReply in detail.\n');
  dreams.user = async (_prompt, cwd) => {
    await commit(
      cwd,
      'AGENTS.md',
      '# Me\n\nKeep replies short.\n',
      'docs: shorter replies\n\nToo long in 3 places.',
    );
    return '- docs: shorter replies';
  };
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

  // The night started before tonight's logs were written, as it does.
  await log('bot:bbb', daysAgo(1), 'Replies too long in bbb');
  await runNight(Date.now() - 60_000);
  expect(prompts.user).toHaveLength(1);
  expect(prompts.user![0]).toContain('Replies too long in bbb');
  expect(prompts.user![0]).toContain('Reply in detail.');
  expect(prompts.user![0]).not.toContain('No, use bun instead of npm here');
  const [p] = await proposals(tab, 'user');
  expect(p?.message).toBe('docs: shorter replies');
  expect(await readFile(join(home, 'AGENTS.md'), 'utf8')).toBe(
    '# Me\n\nReply in detail.\n',
  );

  await tab.request('dream.apply', { id: p!.id });
  expect(await readFile(join(home, 'AGENTS.md'), 'utf8')).toBe(
    '# Me\n\nKeep replies short.\n',
  );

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
