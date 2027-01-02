import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test';
import type { Context } from '@earendil-works/pi-ai';
import {
  fauxAssistantMessage,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux';

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { shows, startBica, type Bica } from '../testing/bica';

// Each test runs a few dozen git processes and waits for the status poll to
// see files written outside Bica. That takes a second or two alone, and
// several times as long while the other test files run alongside.
setDefaultTimeout(15_000);

let bica: Bica;
beforeAll(async () => {
  bica = await startBica();
});
afterAll(() => bica?.stop());

test("the agent's edits show as changes, and a commit records them", async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab);
  const status = tab.watch('git.status', ref);
  await status.until((s) => s?.unstaged.length === 0);

  bica.reply(
    fauxAssistantMessage(
      fauxToolCall('write', {
        path: 'notes.md',
        content: 'written by the agent\n',
        summary: 'Write notes',
      }),
      { stopReason: 'toolUse' },
    ),
    fauxAssistantMessage('Wrote the notes'),
  );
  await tab.request('session.create', {
    ...ref,
    prompt: 'Write notes.md',
    requestId: crypto.randomUUID(),
  });
  await status.until((s) => shows(s?.unstaged, 'notes.md'));
  const file = await tab.request('file.read', { ...ref, path: 'notes.md' });
  expect(shows(file, 'written by the agent')).toBe(true);

  await tab.request('git.commit', { ...ref, message: 'Add notes', all: true });
  const after = await status.until((s) => shows(s?.recent, 'Add notes'));
  expect([...after!.staged, ...after!.unstaged]).toEqual([]);
});

test("a diff's sides load by hash, and a file changed since is never kept under the old one", async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'blobs');
  const status = tab.watch('git.status', ref);
  const file = join(ref.cwd, 'poem.txt');
  await writeFile(file, 'first line\n');
  await status.until((s) => shows(s?.unstaged, 'poem.txt'));
  await tab.request('git.commit', { ...ref, message: 'Add poem', all: true });
  await status.until((s) => shows(s?.recent, 'Add poem'));

  await writeFile(file, 'second line\n');
  const changed = await status.until((s) => !!s?.unstaged[0]?.blobs?.new);
  const blobs = changed!.unstaged[0]!.blobs!;
  const read = (hash: string, { disk = false, path = 'poem.txt' } = {}) => {
    const q = new URLSearchParams({
      project: ref.projectId,
      cwd: ref.cwd,
      path,
    });
    if (disk) q.set('disk', '');
    return fetch(`http://127.0.0.1:${bica.port}/blob/${hash}?${q.toString()}`);
  };
  const before = await read(blobs.old!);
  expect(await before.text()).toBe('first line\n');
  const after = await read(blobs.new!, { disk: true });
  expect(await after.text()).toBe('second line\n');
  expect(after.headers.get('Cache-Control')).toContain('immutable');

  // Edited before the browser asked: the new bytes, but not to keep.
  await writeFile(file, 'third line\n');
  const stale = await read(blobs.new!, { disk: true });
  expect(await stale.text()).toBe('third line\n');
  expect(stale.headers.get('Cache-Control')).toBe('no-store');

  // Only the side on disk falls back, and only to files in the workspace.
  expect((await read(blobs.new!)).status).toBe(404);
  const other = await read(blobs.new!, { disk: true, path: '../poem.txt' });
  expect(other.status).toBe(404);
});

test('more files than one command line holds can be staged and discarded by name', async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'many');
  await writeFile(join(ref.cwd, 'first.txt'), '');
  await tab.request('git.commit', { ...ref, message: 'First', all: true });
  // Over 2 MB of paths, past the limit on macOS and on Linux.
  const folder = `${'a'.repeat(200)}/${'b'.repeat(200)}`;
  const paths = Array.from(
    { length: 3600 },
    (_, i) => `${folder}/${String(i).padStart(200, '0')}`,
  );
  await mkdir(join(ref.cwd, folder), { recursive: true });
  await Promise.all(paths.map((p) => writeFile(join(ref.cwd, p), '')));
  const status = tab.watch('git.status', ref);
  const all = paths.length;

  await tab.request('git.stage', { ...ref, paths });
  await status.until((s) => s?.staged.length === all);
  await tab.request('git.unstage', { ...ref, paths });
  await status.until((s) => s?.unstaged.length === all);
  await tab.request('git.discard', { ...ref, paths });
  await status.until((s) => s && !s.staged.length && !s.unstaged.length);
});

test("a suggested commit message is drawn from what sessions were asked, not from Bica's notes", async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'suggest');
  // The parent, its child, and the parent again once the child reports.
  const answer = (context: Context) => {
    const said = JSON.stringify(context.messages);
    if (said.includes('zebra report')) return fauxAssistantMessage('All done');
    if (said.includes('Message from'))
      return fauxAssistantMessage('zebra report');
    return context.messages.at(-1)?.role === 'toolResult'
      ? fauxAssistantMessage('Started it')
      : fauxAssistantMessage(
          fauxToolCall('session_start', {
            prompt: 'Paint the fence',
            summary: 'Start a child session',
          }),
          { stopReason: 'toolUse' },
        );
  };
  bica.reply(answer, answer, answer, answer);
  const { id } = await tab.request('session.create', {
    ...ref,
    prompt: 'Tidy the garden',
    requestId: crypto.randomUUID(),
  });
  await tab
    .watch('conversation', { id })
    .until((c) => shows(c, 'All done'), 10_000);
  await writeFile(join(ref.cwd, 'fence.txt'), 'white\n');

  await tab.request('settings.update', {
    fastModel: { provider: 'faux', modelId: 'faux-1' },
  });
  let asked = '';
  bica.reply((context) => {
    asked = JSON.stringify(context.messages);
    return fauxAssistantMessage('Paint fence');
  });
  expect(await tab.request('git.suggest', { ...ref, all: true })).toBe(
    'Paint fence',
  );
  expect(asked).toContain('Tidy the garden');
  expect(asked).toContain('Paint the fence');
  expect(asked).not.toContain('zebra report');
});

test('a staged file can be unstaged, before the first commit too', async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'unstage');
  const status = tab.watch('git.status', ref);
  for (const name of ['first.txt', 'second.txt']) {
    await writeFile(join(ref.cwd, name), 'words\n');
    await tab.request('git.stage', { ...ref, paths: [name] });
    await status.until((s) => shows(s?.staged, name));
    await tab.request('git.unstage', { ...ref, paths: [name] });
    const after = await status.until((s) => shows(s?.unstaged, name));
    expect(after!.staged).toEqual([]);
    await tab.request('git.commit', { ...ref, message: name, all: true });
  }
});

test('a name with brackets stages and discards only that file', async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'brackets');
  const status = tab.watch('git.status', ref);
  for (const name of ['page [1].ts', 'page 1.ts'])
    await writeFile(join(ref.cwd, name), 'words\n');
  const paths = ['page [1].ts'];
  await tab.request('git.stage', { ...ref, paths });
  const staged = await status.until((s) => s?.staged.length);
  expect(staged!.staged.map((c) => c.path)).toEqual(paths);
  await tab.request('git.unstage', { ...ref, paths });
  await status.until((s) => s?.unstaged.length === 2);
  await tab.request('git.discard', { ...ref, paths });
  const left = await status.until((s) => s?.unstaged.length === 1);
  expect(left!.unstaged[0]!.path).toBe('page 1.ts');
});
