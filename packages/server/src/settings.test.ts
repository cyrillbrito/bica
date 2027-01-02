import { afterAll, beforeAll, expect, test } from 'bun:test';

import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { DEFAULT_MODELS } from '@bica/shared/default-models';
import { startBica, type Bica } from './testing/bica';

let bica: Bica;
beforeAll(async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'bica-settings-')));
  await mkdir(join(root, 'data'));
  // As an older Bica saved the models picked for the picker.
  await writeFile(
    join(root, 'data/settings.json'),
    JSON.stringify({ enabled: ['anthropic/an-older-one'] }),
  );
  bica = await startBica({ root });
});
afterAll(async () => {
  await bica?.stop();
  await rm(bica.root, { recursive: true, force: true });
});

test('a setting changed on one device shows on the others, and a bad one is refused', async () => {
  const phone = await bica.connect();
  const laptop = await bica.connect();
  const seen = laptop.watch('settings', {});
  await seen.until((s) => s.longCache === true);

  await phone.request('settings.update', { longCache: false });
  await seen.until((s) => s.longCache === false);

  const refusal = (change: object) =>
    phone.request('settings.update', change).then(
      () => 'saved',
      (error: Error) => error.message,
    );
  expect(
    await refusal({ fastModel: { provider: 'faux', modelId: 'missing' } }),
  ).toContain('Unknown model');
  const after = await phone.watch('settings', {}).until(() => true);
  expect(after.longCache).toBe(false);
  expect(after.fastModel).toBeNull();
});

test('only the models the user turned on or off are saved, on top of the ones picked before there were defaults', async () => {
  const tab = await bica.connect();
  const settings = tab.watch('settings', {});
  const picked = { 'anthropic/an-older-one': true };
  expect((await settings.until(() => true)).models).toEqual(picked);

  const onByDefault = `anthropic/${DEFAULT_MODELS.anthropic!.on![0]}`;
  await tab.request('settings.update', { models: { [onByDefault]: false } });
  const off = await settings.until((s) => onByDefault in s.models);
  expect(off.models).toEqual({ ...picked, [onByDefault]: false });

  // On again is the default, so the next update decides.
  await tab.request('settings.update', { models: { [onByDefault]: true } });
  const back = await settings.until((s) => !(onByDefault in s.models));
  expect(back.models).toEqual(picked);
});
