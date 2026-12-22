import { expect, test } from 'bun:test';

import { startBica } from '../testing/bica';
import { causeBug, fakePostHog } from '../testing/posthog';

test('turning telemetry off sends nothing more, not even what was waiting to go', async () => {
  const posthog = await fakePostHog();
  const bica = await startBica({
    env: { BICA_POSTHOG_KEY: 'phc_test', BICA_POSTHOG_HOST: posthog.url },
  });
  const tab = await bica.connect();
  const config = tab.watch('telemetry', {});
  await config.until((c) => c.off === null);
  await causeBug(tab);

  await tab.request('settings.update', { telemetry: false });
  // No key and no install id for the browser to send with.
  expect(await config.until((c) => c.off !== null)).toEqual({ off: 'setting' });
  const relay = await fetch(`http://127.0.0.1:${bica.port}/relay/e/`, {
    method: 'POST',
    body: '{}',
  });
  expect(relay.status).toBe(404);
  await causeBug(tab);
  // Stopping sends what's queued, as quitting does.
  await bica.stop();
  await posthog.stop();
  expect(posthog.requests).toEqual([]);
});
