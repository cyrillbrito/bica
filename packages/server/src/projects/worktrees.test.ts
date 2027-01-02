import { afterAll, beforeAll, expect, test } from 'bun:test';
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux';

import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { $ } from 'bun';

import { startBica, type Bica, type Tab } from '../testing/bica';

let bica: Bica;
beforeAll(async () => {
  bica = await startBica();
});
afterAll(() => bica?.stop());

const DAY = 24 * 60 * 60_000;

async function newSession(tab: Tab, body: object, prompt = 'Fix the cart') {
  bica.reply(fauxAssistantMessage('On it'));
  const { id } = await tab.request('session.create', {
    prompt,
    requestId: crypto.randomUUID(),
    ...body,
  } as never);
  const list = await tab
    .watch('sessions', {})
    .until((l) => l.some((s) => s.id === id && s.status !== 'running'));
  return list.find((s) => s.id === id)!;
}

test("a new worktree starts with the main folder's ignored files, and archiving its last session offers to remove it", async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'shop');
  await writeFile(join(ref.cwd, '.gitignore'), '.env\nnode_modules/\n');
  await tab.request('git.commit', { ...ref, message: 'Ignore', all: true });
  await writeFile(join(ref.cwd, '.env'), 'TOKEN=secret\n');
  await mkdir(join(ref.cwd, 'node_modules/left-pad'), { recursive: true });
  await writeFile(join(ref.cwd, 'node_modules/left-pad/index.js'), 'pad\n');

  const first = await newSession(tab, { ...ref, worktree: true });
  const worktree = first.cwd!;
  expect(worktree).not.toBe(ref.cwd);
  expect(await readFile(join(worktree, '.env'), 'utf8')).toBe('TOKEN=secret\n');
  expect(
    await readFile(join(worktree, 'node_modules/left-pad/index.js'), 'utf8'),
  ).toBe('pad\n');

  const second = await newSession(tab, {
    projectId: ref.projectId,
    cwd: worktree,
  });
  expect(
    await tab.request('session.archive', { id: first.id, archived: true }),
  ).toBeNull();
  expect(
    await tab.request('session.archive', { id: second.id, archived: true }),
  ).toEqual({ projectId: ref.projectId, cwd: worktree });
}, 20_000);

test('a worktree unused for a week goes on its own once all its commits are in main, and one with its own commits stays', async () => {
  const { cleanUpWorktrees } = await import('./cleanup');
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'garden');
  await writeFile(join(ref.cwd, 'README.md'), 'A garden\n');
  await tab.request('git.commit', { ...ref, message: 'Start', all: true });

  const idle = await newSession(tab, { ...ref, worktree: true }, 'Water');
  const busy = await newSession(tab, { ...ref, worktree: true }, 'Plant');
  await writeFile(join(busy.cwd!, 'tomatoes.md'), 'Two rows\n');
  await tab.request('git.commit', {
    projectId: ref.projectId,
    cwd: busy.cwd!,
    message: 'Plant tomatoes',
    all: true,
  });

  await cleanUpWorktrees();
  expect(existsSync(idle.cwd!)).toBe(true);

  await cleanUpWorktrees(Date.now() + 8 * DAY);
  expect(existsSync(idle.cwd!)).toBe(false);
  expect(existsSync(busy.cwd!)).toBe(true);
  const listed = await $`git worktree list --porcelain`.cwd(ref.cwd).text();
  expect(listed).not.toContain(idle.cwd!);
  expect(listed).toContain(busy.cwd!);
  const branches = await $`git branch ${'--format=%(refname:short)'}`
    .cwd(ref.cwd)
    .text();
  // Its folder is the project's, a dash, and its branch.
  expect(branches.split('\n')).not.toContain(
    idle.cwd!.slice(ref.cwd.length + 1),
  );
  await tab
    .watch('sessions', {})
    .until((l) => !!l.find((s) => s.id === idle.id)?.archivedAt);
}, 20_000);

test('worktrees started at once from prompts that begin the same each get their own branch', async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'orchard');
  await writeFile(join(ref.cwd, 'README.md'), 'An orchard\n');
  await tab.request('git.commit', { ...ref, message: 'Start', all: true });

  const started = await Promise.all(
    ['apples', 'pears', 'plums'].map((fruit) =>
      newSession(
        tab,
        { ...ref, worktree: true },
        `Fix one bug in this orchard, the one with the ${fruit}`,
      ),
    ),
  );
  expect(new Set(started.map((s) => s.cwd)).size).toBe(3);
}, 20_000);

test('a project with no commits takes new worktrees, whose branches merge with each other, and its own files stay uncommitted', async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'sprout');
  await writeFile(join(ref.cwd, 'staged.md'), 'Seeds\n');
  await $`git add staged.md`.cwd(ref.cwd);
  await writeFile(join(ref.cwd, 'loose.md'), 'Soil\n');
  const before = await $`git status --porcelain`.cwd(ref.cwd).text();

  const sessions = await Promise.all(
    ['Plant', 'Water'].map((prompt) =>
      newSession(tab, { ...ref, worktree: true }, prompt),
    ),
  );
  expect(await $`git status --porcelain`.cwd(ref.cwd).text()).toBe(before);
  expect(await $`git ls-tree -r HEAD`.cwd(ref.cwd).text()).toBe('');

  const [plant, water] = sessions.map((s) => ({
    projectId: ref.projectId,
    cwd: s.cwd!,
  }));
  for (const [i, at] of [plant!, water!].entries()) {
    await writeFile(join(at.cwd, `${i}.md`), 'Done\n');
    await tab.request('git.commit', { ...at, message: 'Work', all: true });
  }
  await $`git merge -q --no-edit ${water!.cwd.slice(ref.cwd.length + 1)}`.cwd(
    plant!.cwd,
  );
  expect(existsSync(join(plant!.cwd, '1.md'))).toBe(true);
  // Now that it's merged, nothing would be lost, so it goes without asking.
  expect(
    await tab.request('worktree.remove', { ...water!, force: false }),
  ).toBeNull();
  expect(existsSync(water!.cwd)).toBe(false);
}, 20_000);

test('a new worktree starts without waiting on an origin that never answers or wants a sign-in, and says why', async () => {
  const tab = await bica.connect();
  // Takes the connection and never replies, like a dead VPN.
  const silent = Bun.listen({
    hostname: '127.0.0.1',
    port: 0,
    socket: { data() {} },
  });
  const signIn = Bun.serve({
    port: 0,
    fetch: () =>
      new Response('', {
        status: 401,
        headers: { 'WWW-Authenticate': 'Basic realm="shop"' },
      }),
  });
  const origins = [
    [`http://127.0.0.1:${silent.port}/shop.git`, 'origin is not answering'],
    [`http://127.0.0.1:${signIn.port}/shop.git`, 'origin needs a sign-in'],
  ];
  for (const [i, [url, reason]] of origins.entries()) {
    const ref = await bica.project(tab, `offline-${i}`);
    await writeFile(join(ref.cwd, 'README.md'), 'A shop\n');
    await tab.request('git.commit', { ...ref, message: 'Start', all: true });
    const main = (
      await $`git branch --show-current`.cwd(ref.cwd).text()
    ).trim();
    await $`git remote add origin ${url}`.cwd(ref.cwd);
    await $`git update-ref refs/remotes/origin/${main} HEAD`.cwd(ref.cwd);
    await $`git symbolic-ref refs/remotes/origin/HEAD refs/remotes/origin/${main}`.cwd(
      ref.cwd,
    );

    bica.reply(fauxAssistantMessage('On it'));
    const { id, warning } = await tab.request('session.create', {
      ...ref,
      worktree: true,
      prompt: 'Fix the cart',
      requestId: crypto.randomUUID(),
    });
    expect(warning).toContain(reason);
    const list = await tab
      .watch('sessions', {})
      .until((l) => l.some((s) => s.id === id && s.status !== 'running'));
    const cwd = list.find((s) => s.id === id)!.cwd!;
    expect(await readFile(join(cwd, 'README.md'), 'utf8')).toBe('A shop\n');
  }
  silent.stop();
  await signIn.stop();
}, 30_000);

test('removing a project archives its sessions and leaves its folder on disk', async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'bakery');
  const session = await newSession(tab, ref, 'Bake bread');

  await tab.request('project.remove', { id: ref.projectId });

  const projects = await tab
    .watch('projects', {})
    .until((l) => !l.some((p) => p.id === ref.projectId));
  expect(projects.some((p) => p.path === ref.cwd)).toBe(false);
  const sessions = await tab.watch('sessions', {}).until(() => true);
  expect(sessions.find((s) => s.id === session.id)?.archivedAt).toBeTruthy();
  expect(existsSync(ref.cwd)).toBe(true);
}, 20_000);

test('a session that fails to start leaves nothing behind, and never takes a worktree with work in it or one it did not make', async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'attic');
  await writeFile(join(ref.cwd, 'README.md'), 'An attic\n');
  await tab.request('git.commit', { ...ref, message: 'Start', all: true });
  const branches = () =>
    $`git branch ${'--format=%(refname:short)'}`.cwd(ref.cwd).text();
  const before = await branches();
  const worktree = `${ref.cwd}-sweep-the-floor`;
  const start = (body: object = {}) =>
    newSession(tab, { ...ref, worktree: true, ...body }, 'Sweep the floor');
  const nothingLeft = async () => {
    expect(await branches()).toBe(before);
    expect(existsSync(worktree)).toBe(false);
    const sessions = await tab.watch('sessions', {}).until(() => true);
    expect(
      sessions.filter((s) => s.projectId === ref.projectId && !s.archivedAt),
    ).toEqual([]);
  };

  // No sign-in reaches the model.
  const model = { provider: 'anthropic', modelId: 'claude-opus-4-7' };
  const choice = { model, thinkingLevel: 'medium' };
  await expect(start({ choice })).rejects.toThrow('No sign-in reaches');
  await nothingLeft();

  // Git fails once the worktree and its branch are made.
  const hook = join(ref.cwd, '.git/hooks/post-checkout');
  const onCheckout = (script: string) =>
    writeFile(hook, `#!/bin/sh\n${script}\n`, { mode: 0o755 });
  await mkdir(join(ref.cwd, '.git/hooks'), { recursive: true });
  await onCheckout('echo "no checkouts today" >&2; exit 1');
  await expect(start()).rejects.toThrow('no checkouts today');
  await nothingLeft();
  await rm(hook);

  // The prompt can't be saved once the session is made: no folder for its image.
  const attachments = join(bica.root, 'data/attachments');
  await writeFile(attachments, '');
  const images = [{ mimeType: 'image/png', data: 'aGk=', ref: 1 }];
  await expect(start({ images })).rejects.toThrow();
  await nothingLeft();

  // The same, with a file in the worktree by then.
  await onCheckout('echo broom > tools.txt');
  await expect(start({ images })).rejects.toThrow();
  expect(existsSync(join(worktree, 'tools.txt'))).toBe(true);
  await rm(hook);
  await rm(attachments);

  // The user moved and renamed it, so git still knows one at the old path.
  const moved = `${ref.cwd}-moved`;
  await $`git branch -m sweep-the-floor tidy`.cwd(worktree);
  await rename(worktree, moved);
  await expect(start()).rejects.toThrow('already registered');
  expect(await $`git status --porcelain`.cwd(moved).text()).toBe(
    '?? tools.txt\n',
  );
}, 30_000);
