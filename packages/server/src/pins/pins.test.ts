import { afterAll, beforeAll, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';

import { startBica, type Bica } from '../testing/bica';

let bica: Bica;
beforeAll(async () => {
  bica = await startBica();
});
afterAll(() => bica?.stop());

test("pins show on every device, a file stays one pin whatever its view, and a removed folder's pins go", async () => {
  const laptop = await bica.connect();
  const phone = await bica.connect();
  const ref = await bica.project(laptop, 'shop');
  const pins = phone.watch('pins', {});

  await laptop.request('pin.add', {
    ...ref,
    kind: 'file',
    path: 'src/cart.ts',
    view: 'file',
  });
  await laptop.request('pin.add', {
    ...ref,
    kind: 'commit',
    hash: 'abc1234',
    title: 'Fix the cart',
  });
  await pins.until((l) => l.length === 2);

  await laptop.request('pin.add', {
    ...ref,
    kind: 'file',
    path: 'src/cart.ts',
    view: 'changes',
  });
  const both = await pins.until((l) =>
    l.some((p) => 'view' in p && p.view === 'changes'),
  );
  expect(both.map((p) => (p.kind === 'file' ? p.path : p.title))).toEqual([
    'src/cart.ts',
    'Fix the cart',
  ]);

  await laptop.request('pin.remove', {
    ...ref,
    kind: 'commit',
    hash: 'abc1234',
  });
  await pins.until((l) => l.length === 1 && l[0]!.kind === 'file');

  await rm(ref.cwd, { recursive: true });
  const later = await bica.connect();
  expect(await later.watch('pins', {}).until(() => true)).toEqual([]);
});
