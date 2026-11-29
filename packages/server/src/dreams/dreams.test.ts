import { afterAll, beforeAll, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { $ } from 'bun';
import type { Context } from '@earendil-works/pi-ai';
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux';

import { startBica, type Bica, type Tab } from '../testing/bica';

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
  const name = /^Dream for (\S+), night/.exec(prompt)?.[1];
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

test("a dream's commits are proposals on its branch: the next night works on the same branch, and knows which were merged", async () => {
  const tab = await bica.connect();
  const bakery = await project(tab, 'bakery');
  await work(tab, bakery.projectId, 'Run the tests with bun test, not npm');
  dreams.bakery = async (_prompt, cwd) => {
    await writeFile(join(cwd, 'AGENTS.md'), '# Rules\n\nUse bun.\n');
    await $`git commit -qam "docs: say bun, not npm"`.cwd(cwd);
    return 'One commit: AGENTS.md says bun';
  };
  await runNight();
  expect(existsSync(dreamFolder('bakery'))).toBe(true);

  await $`git merge -q dream`.cwd(bakery.cwd);
  await work(tab, bakery.projectId, 'Thanks, bun works');
  dreams.bakery = () => 'Nothing new';
  await runNight();

  const second = prompts.bakery![1]!;
  expect(second).toContain('"docs: say bun, not npm"');
  expect(second).toMatch(/"docs: say bun, not npm" \([\d-]+\): accepted/);
  expect((await dreamsOf(tab, bakery.projectId)).map((s) => s.cwd)).toEqual([
    dreamFolder('bakery'),
    dreamFolder('bakery'),
  ]);
}, 20_000);
