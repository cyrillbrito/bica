import { afterAll, beforeAll, expect, test } from 'bun:test';
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux';

import { startBica, type Bica } from '../testing/bica';
import { fakePostHog, type FakePostHog } from '../testing/posthog';

let posthog: FakePostHog;
let bica: Bica;
beforeAll(async () => {
  posthog = await fakePostHog();
  bica = await startBica({
    env: { BICA_POSTHOG_KEY: 'phc_test', BICA_POSTHOG_HOST: posthog.url },
  });
});
afterAll(() => posthog?.stop());

test('a run that began while telemetry was off is never reported, and Retry reports only what it adds', async () => {
  const tab = await bica.connect();
  const { projectId } = await bica.project(tab);
  const sessions = tab.watch('sessions', {});
  const create = async () =>
    (
      await tab.request('session.create', {
        projectId,
        prompt: 'Hello',
        requestId: crypto.randomUUID(),
      })
    ).id;
  const ends = (id: string, status: string) =>
    sessions.until((l) => l.some((s) => s.id === id && s.status === status));

  await tab.request('settings.update', { telemetry: false });
  const held = bica.hold();
  const off = await create();
  await held.started;
  await tab.request('settings.update', { telemetry: true });
  held.release();
  await ends(off, 'done');

  bica.reply(
    fauxAssistantMessage('', {
      stopReason: 'error',
      errorMessage: '400 invalid request',
    }),
  );
  const failed = await create();
  await ends(failed, 'error');
  bica.reply(fauxAssistantMessage('Answered on retry'));
  await tab.request('session.retry', { id: failed });
  await ends(failed, 'done');
  await bica.stop();

  const runs = posthog.events().filter((e) => e.event === 'run_end');
  expect(
    runs.map((e) => [e.properties.outcome, e.properties.turn_count]),
  ).toEqual([
    ['error', 1],
    ['done', 1],
  ]);
});
