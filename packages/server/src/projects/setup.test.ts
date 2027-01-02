import { afterAll, beforeAll, expect, spyOn, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

import { DEFAULT_MODEL, DEFAULT_MODELS } from '@bica/shared/default-models';
import { startBica, type Bica } from '../testing/bica';

let bica: Bica;
beforeAll(async () => {
  // As on a new install, no model is set and nothing is connected.
  bica = await startBica({ env: { PI_MODEL: undefined } });
});
afterAll(() => bica?.stop());

test('the setup suggests repos in the usual code folders until they are projects', async () => {
  const tab = await bica.connect();
  const home = join(bica.root, 'home');
  for (const repo of ['code/shop', 'code/acme/billing', 'Documents/taxes'])
    await mkdir(join(home, repo, '.git'), { recursive: true });
  await mkdir(join(home, 'code/just-a-folder'), { recursive: true });

  const names = async () =>
    (await tab.request('project.suggest', {})).repos.map((r) => r.name).sort();
  expect(await names()).toEqual(['billing', 'shop']);

  await tab.request('project.add', { path: join(home, 'code/shop') });
  expect(await names()).toEqual(['billing']);
});

test('a new project gets its own folder with git, and never takes one that exists', async () => {
  const tab = await bica.connect();
  const folder = join(bica.root, 'home/code');
  const id = await tab.request('project.create', { folder, name: 'Fresh' });

  const projects = await tab
    .watch('projects', {})
    .until((all) => all.some((p) => p.id === id));
  expect(projects.find((p) => p.id === id)?.name).toBe('Fresh');
  expect(existsSync(join(folder, 'Fresh/.git'))).toBe(true);

  const refusal = (name: string) =>
    tab.request('project.create', { folder, name }).then(
      () => 'made',
      (error: Error) => error.message,
    );
  expect(await refusal('Fresh')).toContain('already exists');
  expect(await refusal('../outside')).toContain("can't start with a dot");
});

test('connecting a provider without the default model makes one of its models the default', async () => {
  // The key is checked with Google, which a test must not reach.
  using _ = spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'));
  const tab = await bica.connect();
  const settings = tab.watch('settings', {});
  const before = await settings.until(() => true);
  expect(before.model).toEqual(DEFAULT_MODEL);

  const accounts = tab.watch('accounts', {});
  await tab.request('account.signIn', { id: 'google', type: 'api_key' });
  const { signIn } = await accounts.until((a) => !!a.signIn?.prompt);
  await tab.request('account.answer', {
    prompt: signIn!.prompt!.id,
    value: 'a-key-for-the-test',
  });

  const after = await settings.until((s) => s.model.provider === 'google');
  expect(after.model.modelId).toBe(DEFAULT_MODELS.google!.start!);
  // Not a pick of theirs, so an update can change it.
  expect(after.fromEnv.model).toBe(true);
});
