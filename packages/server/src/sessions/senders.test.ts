import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Context } from '@earendil-works/pi-ai';
import {
  fauxAssistantMessage,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux';

import { SentEntry } from '@bica/shared/transcript';
import { shows, startBica, type Bica, type Tab } from '../testing/bica';

let bica: Bica;
beforeAll(async () => {
  bica = await startBica();
  bica.reply(...Array.from({ length: 100 }, () => route));
});
afterAll(() => bica?.stop());

let script: Record<string, ((signal?: AbortSignal) => unknown)[]> = {};

/** Answers by the session's first prompt; "Noted" once its script runs out. */
async function route(context: Context, options?: { signal?: AbortSignal }) {
  const first = JSON.stringify(context.messages.find((m) => m.role === 'user'));
  const key = Object.keys(script).find((k) => first.includes(k));
  const next = await (key ? script[key]!.shift() : undefined)?.(
    options?.signal,
  );
  return (next ?? fauxAssistantMessage('Noted')) as ReturnType<
    typeof fauxAssistantMessage
  >;
}

function calls(name: string, args: Record<string, unknown>) {
  return fauxAssistantMessage(fauxToolCall(name, { summary: name, ...args }), {
    stopReason: 'toolUse',
  });
}

async function start(tab: Tab, prompt: string) {
  const { projectId } = await bica.project(tab);
  const { id } = await tab.request('session.create', {
    projectId,
    prompt,
    requestId: crypto.randomUUID(),
  });
  return id;
}

const WORDS = 'the build is broken';

// How each sender leaves its words waiting while the session works, and who
// the transcript then says they are from; undefined: the user.
const senders = {
  user: {
    from: undefined,
    send: (tab: Tab, id: string) =>
      tab.request('session.submit', {
        id,
        prompt: WORDS,
        requestId: crypto.randomUUID(),
      }),
  },
  Bica: {
    from: 'Bica',
    // The schedule the session set as it started fires.
    send: async () => {},
  },
  'another session': {
    from: 'Messenger writes',
    send: async (tab: Tab, id: string) => {
      script['Messenger writes'] = [
        () => calls('session_send', { id, message: WORDS }),
      ];
      await start(tab, 'Messenger writes');
    },
  },
};

for (const [sender, { from, send }] of Object.entries(senders))
  for (const action of ['queue', 'Send now', 'Stop'] as const)
    test(`${action} on a message from ${sender} keeps whose it is`, async () => {
      const tab = await bica.connect();
      const { promise: released, resolve: release } = Promise.withResolvers();
      script = {
        Target: [
          () =>
            sender === 'Bica'
              ? calls('schedule', {
                  action: 'create',
                  in_minutes: 0.01,
                  prompt: WORDS,
                })
              : calls('bash', { command: 'true' }),
          async (signal) => {
            // A real provider stops when the run is stopped.
            signal?.addEventListener('abort', release);
            await released;
            return calls('bash', { command: 'true' });
          },
        ],
      };
      const id = await start(tab, 'Target');
      const chat = tab.watch('conversation', { id });
      await chat.until((c) => c?.entries.some((e) => shows(e, 'toolResult')));
      await send(tab, id);
      const inbox = (c: typeof chat.value) => c?.docs['pi.inbox']?.items ?? [];
      const held = await chat.until((c) => inbox(c).length);
      // Read from what is stored: the transcript would also find a sender in
      // the label the agent reads.
      const landed = () =>
        chat
          .value!.entries.filter(
            (e) => shows(e.model, WORDS) && e.model?.[0]?.role === 'user',
          )
          .map((e) => (SentEntry.is(e) ? e.data.label : 'you'));

      if (action === 'Send now')
        await tab.request('session.push', {
          id,
          submission: Number(inbox(held)[0]!.id),
        });
      if (action === 'Stop') {
        const returned = await tab.request('session.stop', { id });
        expect(returned.map((p) => p.prompt)).toEqual(from ? [] : [WORDS]);
        // Stopped is stopped: what's kept waits, and starts nothing.
        await chat.until((c) => !c?.docs['pi.live']?.run);
        expect(inbox(chat.value)).toHaveLength(from ? 1 : 0);
        expect(landed()).toEqual([]);
        await tab.request('session.submit', {
          id,
          prompt: 'Carry on',
          requestId: crypto.randomUUID(),
        });
      }
      release(undefined);
      await chat.until(
        (c) =>
          shows(c, action === 'Stop' ? 'Carry on' : WORDS) &&
          !inbox(c).length &&
          !c?.docs['pi.live']?.run,
      );
      expect(landed()).toEqual(
        action === 'Stop' && !from ? [] : [from ?? 'you'],
      );
    });
