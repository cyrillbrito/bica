// Stands between Bica and Claude when a run uses a real model. It runs in a
// container of its own, with the sign-in and a network; the one Bombadil
// clicks in has neither, and reaches it through a socket in a shared folder.
// So an agent there can't read the sign-in, and can only ask for one model, a
// limited number of times. Every answer is saved.
//   bun gateway.ts sign-in
//   bun gateway.ts serve <model id> <max calls>
import { chmod } from 'node:fs/promises';
import type { Credential, CredentialStore } from '@earendil-works/pi-ai';
import { builtinModels } from '@earendil-works/pi-ai/providers/all';

import { SOCKET } from './summary';

const file = Bun.file('/sign-in/auth.json');
let writing: Promise<unknown> = Promise.resolve();

const credentials: CredentialStore = {
  read: async () =>
    (await file.exists()) ? ((await file.json()) as Credential) : undefined,
  list: async () => {
    const saved = await credentials.read('anthropic');
    return saved ? [{ providerId: 'anthropic', type: saved.type }] : [];
  },
  modify: (id, fn) => {
    // One at a time: a refresh token works once.
    const next = writing
      .catch(() => {})
      .then(async () => {
        const saved = await credentials.read(id);
        const changed = await fn(saved);
        if (!changed) return saved;
        await Bun.write(file, JSON.stringify(changed), { mode: 0o600 });
        return changed;
      });
    writing = next;
    return next;
  },
  delete: () => file.delete(),
};
const models = builtinModels({ credentials });

const [command, model, maxCalls] = process.argv.slice(2);
if (command === 'sign-in') await signIn();
else if (await file.exists()) serve(model!, Number(maxCalls));
else console.log('not signed in');

async function signIn() {
  await models.login('anthropic', 'oauth', {
    notify(event) {
      if (event.type === 'auth_url')
        console.log(
          `\nOpen this page and sign in to Claude:\n\n${event.url}\n`,
        );
    },
    prompt: async (asked) =>
      asked.type === 'select'
        ? 'copy_code'
        : (prompt('Paste the code it shows:') ?? ''),
  });
  console.log('\nSigned in. Only real-model runs of Bombadil use this.');
  process.exit(0);
}

function refuse(message: string) {
  // A 400, so Bica doesn't try again.
  return Response.json(
    { type: 'error', error: { type: 'invalid_request_error', message } },
    { status: 400 },
  );
}

function serve(allowed: string, max: number) {
  let calls = 0;
  Bun.serve({
    unix: SOCKET,
    idleTimeout: 0,
    async fetch(req) {
      const { pathname, search } = new URL(req.url);
      if (req.method !== 'POST' || pathname !== '/v1/messages')
        return refuse('Only messages are let through');
      const body = await req.text();
      const asked = (JSON.parse(body) as { model: string }).model;
      if (asked !== allowed) return refuse(`This run may only use ${allowed}`);
      if (calls >= max)
        return refuse(`The run's ${max} model calls are used up`);
      const n = ++calls;
      const signedIn = await models.getAuth('anthropic');
      const headers = new Headers(req.headers);
      headers.set('authorization', `Bearer ${signedIn?.auth.apiKey}`);
      for (const name of ['host', 'content-length', 'accept-encoding'])
        headers.delete(name);
      const started = Date.now();
      const reply = await fetch(
        `https://api.anthropic.com/v1/messages${search}`,
        { method: 'POST', headers, body, signal: req.signal },
      );
      const kept = new Headers(reply.headers);
      for (const name of ['content-encoding', 'content-length'])
        kept.delete(name);
      if (!reply.body) return new Response(null, { status: reply.status });
      const [answer, copy] = reply.body.tee();
      void save(n, started, body, reply, copy);
      return new Response(answer, { status: reply.status, headers: kept });
    },
  });
  void chmod(SOCKET, 0o666).then(() => console.log('ready'));
}

/** Keeps an answer with the time of each piece. */
async function save(
  n: number,
  started: number,
  request: string,
  reply: Response,
  body: ReadableStream<Uint8Array>,
) {
  const pieces: { ms: number; text: string }[] = [];
  const decoder = new TextDecoder();
  try {
    for await (const chunk of body)
      pieces.push({
        ms: Date.now() - started,
        text: decoder.decode(chunk, { stream: true }),
      });
  } catch {
    // Stopped halfway: what came is still worth keeping.
  }
  await Bun.write(
    `/out/answers/${String(n).padStart(4, '0')}.json`,
    JSON.stringify({
      status: reply.status,
      // How much of the plan is used.
      limits: Object.fromEntries(
        [...reply.headers].filter(([name]) => name.includes('ratelimit')),
      ),
      request: JSON.parse(request),
      pieces,
    }),
  );
}
