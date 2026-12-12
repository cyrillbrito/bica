import { afterAll, beforeAll, expect, test } from 'bun:test';

import { startBica, type Bica } from './testing/bica';

let bica: Bica;
beforeAll(async () => {
  bica = await startBica();
});
afterAll(() => bica?.stop());

test('/health names the server as Bica, so the server picker can tell it from another site', async () => {
  const res = await fetch(`http://127.0.0.1:${bica.port}/health`);
  expect(res.status).toBe(200);
  expect(res.headers.get('cache-control')).toBe('no-store');
  expect(await res.json()).toMatchObject({ app: 'bica', macOverlay: true });
});
