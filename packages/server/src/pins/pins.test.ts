import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdir, rename } from 'node:fs/promises';
import { join } from 'node:path';

import type { Pin } from '@bica/shared/protocol';
import { startBica, type Bica } from '../testing/bica';

let bica: Bica;
beforeAll(async () => {
  bica = await startBica();
});
afterAll(() => bica?.stop());

function names(pins: Pin[]) {
  return pins.map((p) =>
    p.kind === 'file' || p.kind === 'outside' ? p.path : p.title,
  );
}

test('pins show on every device, and a file stays one pin whatever its view', async () => {
  const laptop = await bica.connect();
  const phone = await bica.connect();
  const ref = await bica.project(laptop, 'shop');
  const pins = phone.watch('pins', {});
  const cart = { ...ref, kind: 'file', path: 'src/cart.ts' } as const;
  const commit = { ...ref, kind: 'commit', hash: 'abc1234' } as const;

  await laptop.request('pin.add', { ...cart, view: 'file' });
  await laptop.request('pin.add', { ...commit, title: 'Fix the cart' });
  await pins.until((l) => l.length === 2);

  await laptop.request('pin.add', { ...cart, view: 'changes' });
  const both = await pins.until((l) =>
    l.some((p) => 'view' in p && p.view === 'changes'),
  );
  expect(names(both)).toEqual(['src/cart.ts', 'Fix the cart']);

  // The commit by its hash alone, as a link names it.
  await laptop.request('pin.remove', commit);
  expect(names(await pins.until((l) => l.length === 1))).toEqual([
    'src/cart.ts',
  ]);

  await laptop.request('pin.remove', { ...cart, view: 'file' });
  await pins.until((l) => !l.length);
});

test("a missing folder's pins come back with it, and a removed project's are gone", async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'away');
  const other = await bica.project(tab, 'here');
  const now = async () =>
    names(await (await bica.connect()).watch('pins', {}).until(() => true));
  const pin = (where: typeof ref, path: string) =>
    tab.request('pin.add', { ...where, kind: 'file', path, view: 'file' });

  await pin(ref, 'far.md');
  await rename(ref.cwd, `${ref.cwd}.moved`);
  await pin(other, 'near.md');
  expect(await now()).toEqual(['near.md']);

  await rename(`${ref.cwd}.moved`, ref.cwd);
  expect(await now()).toEqual(['far.md', 'near.md']);

  await tab.request('project.remove', { id: ref.projectId });
  expect(await now()).toEqual(['near.md']);
  await tab.request('project.remove', { id: other.projectId });
});

test('a pin says when its page is gone, comes back with it, and an artifact goes by its current title', async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'notes');
  const artifacts = join(bica.root, 'data/artifacts');
  const files = {
    plan: join(ref.cwd, 'plan.md'),
    report: join(bica.root, 'report.md'),
    sales: join(artifacts, 'sales.html'),
  };
  await mkdir(artifacts, { recursive: true });
  await Bun.write(files.plan, '# Plan');
  await Bun.write(files.report, '# Report');
  await Bun.write(files.sales, '<title>Sales in May</title>');
  const gone = (l: Pin[]) => l.filter((p) => p.missing).map((p) => p.kind);

  await tab.request('pin.add', {
    ...ref,
    kind: 'file',
    path: 'plan.md',
    view: 'file',
  });
  await tab.request('pin.add', { kind: 'outside', path: files.report });
  await tab.request('pin.add', { kind: 'artifact', name: 'sales' });
  const before = await tab.watch('pins', {}).until((l) => l.length === 3);
  expect(names(before)).toEqual(['plan.md', files.report, 'Sales in May']);
  expect(gone(before)).toEqual([]);

  for (const file of Object.values(files)) await rename(file, `${file}.old`);
  const without = await (
    await bica.connect()
  )
    .watch('pins', {})
    .until((l) => gone(l).length);
  expect(gone(without)).toEqual(['file', 'outside', 'artifact']);

  for (const file of Object.values(files)) await rename(`${file}.old`, file);
  const back = await (
    await bica.connect()
  )
    .watch('pins', {})
    .until((l) => !gone(l).length);
  expect(back).toHaveLength(3);
});

test("a file outside its workspace, or in a folder that isn't one, can't be pinned", async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'safe');
  const pin = (cwd: string, path: string) =>
    tab.request('pin.add', { ...ref, cwd, kind: 'file', path, view: 'file' });
  expect(pin(ref.cwd, '../secret.txt')).rejects.toThrow('outside');
  expect(pin(bica.root, 'secret.txt')).rejects.toThrow('not a workspace');
});
