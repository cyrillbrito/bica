import { afterAll, beforeAll, expect, test } from 'bun:test';
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux';

import { shows, startBica, type Bica, type Tab } from '../testing/bica';

// A provider's model list. It quotes the key back, as OpenAI's does.
let answer: (key: string) => Response;
const provider = Bun.serve({
  port: 0,
  fetch: (req) => answer(req.headers.get('authorization')!.slice(7)),
});

const KEY = 'sk-made-up-key-0123456789';
let bica: Bica;
let tab: Tab;

beforeAll(async () => {
  bica = await startBica();
  tab = await bica.connect();
});
afterAll(async () => {
  await bica.stop();
  await provider.stop(true);
});

/** Saves KEY for a new provider at `baseUrl`, and returns where that ended. */
async function save(id: string, baseUrl = provider.url.origin) {
  const { models } = await import('../models/registry');
  const faux = fauxProvider({ provider: id }).provider;
  const list = faux.getModels().map((m) => ({ ...m, baseUrl }));
  models.setProvider({
    ...faux,
    name: 'Acme',
    getModels: () => list,
    auth: {
      apiKey: {
        name: 'Acme API key',
        login: async ({ prompt }) => ({
          type: 'api_key',
          key: await prompt({ type: 'secret', message: 'Key' }),
        }),
        resolve: async () => undefined,
      },
    },
  });
  const accounts = tab.watch('accounts', {});
  await tab.request('account.signIn', { id, type: 'api_key' });
  const asked = await accounts.until((a) => a.signIn?.prompt);
  await tab.request('account.answer', {
    prompt: asked.signIn!.prompt!.id,
    value: KEY,
  });
  const ended = await accounts.until((a) => !a.signIn || a.signIn.error);
  accounts.stop();
  const { credentials } = await import('../models/credentials');
  return {
    saved: !!(await credentials.read(id)),
    error: ended.signIn?.error ?? null,
    leaked: shows(ended, KEY),
  };
}

test('a key the provider refuses is not saved, and the reason never quotes it', async () => {
  const refusals: [number, object][] = [
    [401, { error: { code: 'invalid_api_key', message: 'Incorrect: KEY' } }],
    // xAI's and Google's answers aren't a 401.
    [400, { error: 'Incorrect API key provided: KEY' }],
    [400, { error: { message: 'API key not valid. Please pass a valid one' } }],
  ];
  for (const [i, [status, body]] of refusals.entries()) {
    answer = (key) =>
      new Response(JSON.stringify(body).replace('KEY', key), { status });
    const result = await save(`refused-${i}`);
    expect(result).toMatchObject({ saved: false, leaked: false });
    expect(result.error).toContain("Acme doesn't recognize this key");
  }
});

test('any other answer saves the key', async () => {
  const answers: Record<string, () => Response> = {
    accepted: () => Response.json({ data: [] }),
    // OpenAI's answer to a good key that may not list models.
    limited: () =>
      Response.json(
        {
          error: {
            message:
              "You have insufficient permissions for this operation. Missing scopes: api.model.read. Check that you have the correct role in your organization, and if you're using a restricted API key, that it has the necessary scopes.",
            type: 'invalid_request_error',
          },
        },
        { status: 401 },
      ),
    unpaid: () => Response.json({ error: 'No credit left' }, { status: 402 }),
    forbidden: () => new Response('Forbidden', { status: 403 }),
    broken: () => new Response('Invalid API key', { status: 500 }),
    listless: () => new Response('Not found', { status: 404 }),
  };
  for (const [id, reply] of Object.entries(answers)) {
    answer = reply;
    expect([id, await save(id)]).toEqual([
      id,
      { saved: true, error: null, leaked: false },
    ]);
  }
  // Nothing listens on port 1.
  expect(await save('unreachable', 'http://127.0.0.1:1')).toMatchObject({
    saved: true,
    error: null,
  });
});
