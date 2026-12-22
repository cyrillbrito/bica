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

test('a posted form stays open through other prompts until it is answered or dismissed on its card, and the agent hears which', async () => {
  for (const c of [
    { answer: true, heard: 'My answers to your form "Which channel?":\nBeta' },
    { answer: false, heard: 'I dismissed your form "Which channel?"' },
  ]) {
    const tab = await bica.connect();
    const heard: string[] = [];
    bica.reply(
      askFor({
        questions: [
          {
            question: 'Which channel?',
            options: [{ label: 'Beta' }, { label: 'Stable' }],
          },
        ],
      }),
      fauxAssistantMessage('Carrying on meanwhile'),
      fauxAssistantMessage('Unrelated answer'),
      (context) => {
        heard.push(lastPrompt(context));
        return fauxAssistantMessage('Thanks');
      },
    );
    const id = await start(tab, 'Ship it');
    const conversation = tab.watch('conversation', { id });
    await conversation.until((v) => shows(v, 'Carrying on meanwhile'));
    await statusIs(tab, id, 'waiting');

    // A prompt typed after it used to answer it; a posted form stays.
    await tab.request('session.submit', {
      id,
      prompt: 'Something else first',
      requestId: crypto.randomUUID(),
    });
    await conversation.until((v) => shows(v, 'Unrelated answer'));
    await statusIs(tab, id, 'waiting');
    const card = cards(await conversation.until((v) => cards(v)[0]?.open))[0]!;

    if (c.answer)
      await tab.request('request.answer', {
        session: id,
        call: card.key,
        value: JSON.stringify(['Beta']),
      });
    else await tab.request('request.dismiss', { session: id, call: card.key });
    await conversation.until((v) => shows(v, 'Thanks'));
    expect(heard[0]).toStartWith(c.heard);
    expect(cards(await conversation.until(() => true))[0]?.open).toBe(false);
    await expect(
      tab.request('request.answer', {
        session: id,
        call: card.key,
        value: JSON.stringify(['Stable']),
      }),
    ).rejects.toThrow('no longer open');
  }
});

test('answers queued on a posted form survive Stop, and reach the agent with the next prompt', async () => {
  const tab = await bica.connect();
  bica.reply(
    askFor({ questions: [{ question: 'Which name?', type: 'text' }] }),
  );
  const held = bica.hold();
  const id = await start(tab, 'Name it');
  await held.started;
  const conversation = tab.watch('conversation', { id });
  const card = cards(await conversation.until((v) => cards(v)[0]?.open))[0]!;
  await tab.request('request.answer', {
    session: id,
    call: card.key,
    value: JSON.stringify(['Heron']),
  });
  // Not a draft: the card is closed, so its answers have nowhere else to go.
  expect(await tab.request('session.stop', { id })).toEqual([]);
  bica.reply((context) =>
    fauxAssistantMessage(shows(context, 'Heron') ? 'Got it' : 'No answers'),
  );
  await tab.request('session.submit', {
    id,
    prompt: 'Carry on',
    requestId: crypto.randomUUID(),
    whenBusy: 'steer',
  });
  await conversation.until((v) => shows(v, 'Got it'));
});

test('a form the agent waits on can still be answered after a compaction', async () => {
  const tab = await bica.connect();
  bica.reply(fauxAssistantMessage('Ready'));
  // Long enough that a compaction has something to summarize.
  const id = await start(tab, `Ship it ${'words '.repeat(12_000)}`);
  await statusIs(tab, id, 'done');
  bica.reply(
    askFor({
      wait: true,
      questions: [{ question: 'Which name?', type: 'text' }],
    }),
  );
  await tab.request('session.submit', {
    id,
    prompt: `Go on ${'words '.repeat(12_000)}`,
    requestId: crypto.randomUUID(),
  });
  await statusIs(tab, id, 'waiting');
  bica.reply(fauxAssistantMessage('<summary>shipping</summary>'));
  await tab.request('session.compact', { id });
  const conversation = tab.watch('conversation', { id });
  const view = await conversation.until((v) => shows(v, 'pi.compaction'));
  bica.reply(fauxAssistantMessage('Named'));
  await tab.request('request.answer', {
    session: id,
    call: cards(view)[0]!.key,
    value: JSON.stringify(['Heron']),
  });
  await conversation.until((v) => shows(v, 'Named'));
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
