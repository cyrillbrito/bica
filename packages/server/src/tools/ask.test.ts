import { afterAll, beforeAll, expect, test } from 'bun:test';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Context } from '@earendil-works/pi-ai';
import {
  fauxAssistantMessage,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux';

import type { ProjectedView } from '@bica/shared/projection';
import { toMessages } from '@bica/shared/transcript';
import { shows, startBica, type Bica, type Tab } from '../testing/bica';

let bica: Bica;
beforeAll(async () => {
  bica = await startBica();
});
afterAll(() => bica?.stop());

function askFor(args: Record<string, unknown>) {
  return fauxAssistantMessage(
    fauxToolCall('ask', { ...args, summary: 'Ask the user' }),
    { stopReason: 'toolUse' },
  );
}

/** The form cards the user sees, newest last. */
function cards(view: ProjectedView | null) {
  return view
    ? toMessages(view).flatMap((m) => (m.kind === 'request' ? [m] : []))
    : [];
}

async function start(tab: Tab, prompt: string) {
  const { projectId } = await bica.project(tab, crypto.randomUUID());
  const { id } = await tab.request('session.create', {
    projectId,
    prompt,
    requestId: crypto.randomUUID(),
  });
  return id;
}

function statusIs(tab: Tab, id: string, status: string) {
  return tab
    .watch('sessions', {})
    .until((l) => l.some((s) => s.id === id && s.status === status));
}

/** The last prompt the model was given, as text. */
function lastPrompt(context: Context) {
  const m = context.messages.findLast((x) => x.role === 'user');
  return typeof m?.content === 'string'
    ? m.content
    : (m?.content ?? []).map((b) => ('text' in b ? b.text : '')).join('');
}

/** A session whose agent asked, and stopped: with its form posted, or to wait. */
async function asked(kind: 'posted' | 'waiting') {
  const tab = await bica.connect();
  // Long enough that a compaction has something to summarize.
  const words = 'words '.repeat(12_000);
  bica.reply(fauxAssistantMessage('Ready'));
  const id = await start(tab, words);
  await statusIs(tab, id, 'done');
  bica.reply(
    askFor({
      wait: kind === 'waiting',
      questions: [{ question: 'Which name?', type: 'text' }],
    }),
  );
  if (kind === 'posted') bica.reply(fauxAssistantMessage('Carrying on'));
  await tab.request('session.submit', {
    id,
    prompt: words,
    requestId: crypto.randomUUID(),
  });
  const conversation = tab.watch('conversation', { id });
  await statusIs(tab, id, 'waiting');
  const { key } = cards(await conversation.until((v) => cards(v)[0]?.open))[0]!;
  return {
    tab,
    id,
    conversation,
    card: () => cards(conversation.value ?? null)[0],
    answer: (session = id) =>
      tab.request('request.answer', {
        session,
        call: key,
        value: JSON.stringify(['Heron']),
      }),
    dismiss: () => tab.request('request.dismiss', { session: id, call: key }),
    type: (words: string, session = id) =>
      tab.request('session.submit', {
        id: session,
        prompt: words,
        requestId: crypto.randomUUID(),
      }),
  };
}

for (const kind of ['posted', 'waiting'] as const) {
  test(`a ${kind} form closes once answered or dismissed, and the agent hears which`, async () => {
    for (const c of [
      { act: 'answer', heard: 'My answers to your form "Which name?":\nHeron' },
      { act: 'dismiss', heard: 'I dismissed your form "Which name?"' },
    ] as const) {
      const s = await asked(kind);
      let heard = '';
      bica.reply((context) => {
        heard = lastPrompt(context);
        return fauxAssistantMessage('Thanks');
      });
      await s[c.act]();
      await s.conversation.until((v) => shows(v, 'Thanks'));
      expect(heard).toStartWith(c.heard);
      await statusIs(s.tab, s.id, 'done');
      expect(s.card()?.open).toBe(false);
      await expect(s.answer()).rejects.toThrow('no longer open');
    }
  });

  test(`a prompt typed after a ${kind} form ${kind === 'posted' ? 'leaves it open' : 'answers it'}`, async () => {
    const s = await asked(kind);
    bica.reply(fauxAssistantMessage('Read it'));
    await s.type('Call it Egret');
    await s.conversation.until((v) => shows(v, 'Read it'));
    await statusIs(s.tab, s.id, kind === 'posted' ? 'waiting' : 'done');
    expect(s.card()?.open).toBe(kind === 'posted');
    expect(s.card()?.answer?.text).toBe(
      kind === 'posted' ? undefined : 'Call it Egret',
    );
  });

  test(`the answer to a ${kind} form survives Stop`, async () => {
    const s = await asked(kind);
    const held = bica.hold();
    // A posted form is answered while the agent works, so its answer queues.
    if (kind === 'posted') {
      await s.type('Something else first');
      await held.started;
    }
    await s.answer();
    await held.started;
    // Not a draft: the card is closed, so its answer has nowhere else to go.
    expect(await s.tab.request('session.stop', { id: s.id })).toEqual([]);
    bica.reply((context) =>
      fauxAssistantMessage(shows(context, 'Heron') ? 'Got it' : 'No answer'),
    );
    await s.tab.request('session.submit', {
      id: s.id,
      prompt: 'Carry on',
      requestId: crypto.randomUUID(),
      whenBusy: 'steer',
    });
    await s.conversation.until((v) => shows(v, 'Got it'));
  });

  test(`a fork can't answer a ${kind} form, and doesn't wait on it`, async () => {
    const s = await asked(kind);
    const fork = await s.tab.request('session.fork', { id: s.id });
    await statusIs(s.tab, fork, 'idle');
    await expect(s.answer(fork)).rejects.toThrow('no longer open');
    bica.reply(fauxAssistantMessage('Going another way'));
    await s.type('Try something else', fork);
    await s.tab
      .watch('conversation', { id: fork })
      .until((v) => shows(v, 'Going another way'));
    await statusIs(s.tab, s.id, 'waiting');
  });

  test(`a ${kind} form can still be answered after a compaction`, async () => {
    const s = await asked(kind);
    bica.reply(fauxAssistantMessage('<summary>shipping</summary>'));
    await s.tab.request('session.compact', { id: s.id });
    await s.conversation.until((v) => shows(v, 'pi.compaction'));
    bica.reply(fauxAssistantMessage('Named'));
    await s.answer();
    await s.conversation.until((v) => shows(v, 'Named'));
  });
}

test('a prompt queued before the agent asks and waits answers it', async () => {
  const tab = await bica.connect();
  const held = bica.hold(
    askFor({
      wait: true,
      questions: [{ question: 'Which name?', type: 'text' }],
    }),
  );
  const id = await start(tab, 'Ship it');
  await held.started;
  await tab.request('session.submit', {
    id,
    prompt: 'Call it Egret',
    requestId: crypto.randomUUID(),
    whenBusy: 'followUp',
  });
  bica.reply(fauxAssistantMessage('Read it'));
  held.release();
  const conversation = tab.watch('conversation', { id });
  const view = await conversation.until((v) => shows(v, 'Read it'));
  await statusIs(tab, id, 'done');
  expect(cards(view)[0]?.answer?.text).toBe('Call it Egret');
});

test("a secret typed in a form reaches the agent's commands as a variable, and never the model or the stored session", async () => {
  const tab = await bica.connect();
  const secret = 'sk-test-0123456789abcdef';
  const contexts: string[] = [];
  const seen = (context: Context) => contexts.push(JSON.stringify(context));
  bica.reply(
    askFor({
      wait: true,
      questions: [
        {
          question: 'Which key should checkout use?',
          type: 'secret',
          name: 'CHECKOUT_KEY',
        },
      ],
    }),
    (context) => {
      seen(context);
      return fauxAssistantMessage(
        fauxToolCall('bash', {
          command: 'echo "the key is $CHECKOUT_KEY"',
          summary: 'Print the key',
        }),
        { stopReason: 'toolUse' },
      );
    },
    (context) => {
      seen(context);
      return fauxAssistantMessage('Key in place');
    },
  );
  const id = await start(tab, 'Set up checkout');
  const conversation = tab.watch('conversation', { id });
  const card = cards(await conversation.until((v) => cards(v)[0]?.open))[0]!;
  await tab.request('request.answer', {
    session: id,
    call: card.key,
    value: JSON.stringify(['']),
    secrets: { CHECKOUT_KEY: secret },
  });
  await conversation.until((v) => shows(v, 'Key in place'));

  // The command had it: its output names the variable in its place.
  expect(contexts.at(-1)).toContain('the key is [secret $CHECKOUT_KEY]');
  expect(contexts.join('')).not.toContain(secret);
  // Everything Bica stored but the secrets file itself.
  const data = join(bica.root, 'data');
  for (const name of await readdir(data, { recursive: true })) {
    if (name === 'secrets.json') continue;
    const file = Bun.file(join(data, name));
    if ((await file.stat()).isFile())
      expect((await file.text()).includes(secret)).toBe(false);
  }
});
