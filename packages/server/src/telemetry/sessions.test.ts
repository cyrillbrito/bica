import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Context } from '@earendil-works/pi-ai';
import {
  fauxAssistantMessage,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux';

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

/** The parent's prompt starts a child and a scheduled run; every other prompt just ends. */
function answer(context: Context) {
  const last = context.messages.at(-1);
  if (last?.role === 'toolResult') return fauxAssistantMessage('Done');
  const text = JSON.stringify(last?.content ?? '');
  // A child's prompt names its parent's title, so it has the words too.
  if (
    text.includes('Plan the zebra work') &&
    !/(Count|Check) the zebras/.test(text)
  )
    return fauxAssistantMessage(
      [
        fauxToolCall('session_start', {
          prompt: 'Count the zebras',
          summary: 'Split the work',
        }),
        fauxToolCall('schedule', {
          action: 'create',
          in_minutes: 0.02,
          prompt: 'Check the zebras',
          new_session: true,
          summary: 'Check later',
        }),
      ],
      { stopReason: 'toolUse' },
    );
  return fauxAssistantMessage('Nothing new');
}

test('session_create says who started each session: the user, another session, a schedule, or a fork', async () => {
  bica.reply(...Array.from({ length: 20 }, () => answer));
  const tab = await bica.connect();
  const { projectId } = await bica.project(tab, 'zebra-project');
  const { id } = await tab.request('session.create', {
    projectId,
    prompt: 'Plan the zebra work',
    requestId: crypto.randomUUID(),
  });
  const sessions = tab.watch('sessions', {});
  // The parent, its child, and the schedule's run.
  await sessions.until((l) => l.length >= 3);
  await tab.request('session.fork', { id });
  await sessions.until((l) => l.length >= 4);
  await bica.stop();

  const events = posthog.events();
  const created = events.filter((e) => e.event === 'session_create');
  expect(
    created
      .map(
        (e) =>
          `${String(e.properties.origin)} ${String(e.properties.is_child)}`,
      )
      .sort((a, b) => a.localeCompare(b)),
  ).toEqual(['fork false', 'schedule true', 'session true', 'user false']);
  expect(events.find((e) => e.event === 'schedule_create')).toMatchObject({
    properties: { by: 'agent', is_repeat: false, is_new_session: true },
  });
  expect(events.find((e) => e.event === 'schedule_fire')).toMatchObject({
    properties: { is_repeat: false, is_new_session: true, is_late: false },
  });
  expect(JSON.stringify(posthog.requests)).not.toContain('zebra');
});
