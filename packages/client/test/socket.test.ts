import { expect, test } from 'bun:test';
import { createMemo, createRenderEffect, createRoot } from 'solid-js';

import type { ServerMessage, Topic } from '@bica/shared/protocol';

// The browser's side of the socket, with the test as the server. It runs on
// Solid's browser build, which the `test` script asks for.
let socket!: FakeSocket;
const subs = new Map<Topic, number>();
class FakeSocket {
  static OPEN = 1;
  readyState = 1;
  onopen!: () => void;
  onmessage!: (event: { data: string }) => void;
  constructor() {
    socket = this;
  }
  send(data: string) {
    const { type, topic, sub } = JSON.parse(data);
    if (type === 'subscribe') subs.set(topic, sub);
  }
}
Object.assign(globalThis, {
  WebSocket: FakeSocket,
  location: { protocol: 'http:', host: 'localhost', search: '' },
  sessionStorage: { getItem: () => null },
  addEventListener() {},
  document: { addEventListener() {} },
});
const { useTopic, useTopicWhenReady } = await import('../src/socket/socket');

/** Long enough for Solid to draw what came, if it is going to. */
function drawn() {
  return Bun.sleep(5);
}
async function tell(topic: Topic, message: object) {
  const data = { ...message, sub: subs.get(topic)! } as ServerMessage;
  socket.onmessage({ data: JSON.stringify(data) });
  await drawn();
}

test('a reply that streams while part of the page still waits loses nothing', async () => {
  let reply: unknown;
  createRoot(() => {
    const conversation = useTopicWhenReady('conversation', () => ({
      id: 'one',
    })) as () => { text: string } | undefined;
    const models = useTopic('models', () => ({}));
    const text = createMemo(() => conversation()?.text);
    createRenderEffect(text, (now) => void (reply = now));
    // As the model picker: there once the conversation is, and waiting.
    createRenderEffect(
      () => conversation() && models(),
      () => {},
    );
  });
  await drawn();
  socket.onopen();
  await drawn();

  await tell('conversation', {
    type: 'snapshot',
    n: 0,
    value: { text: 'The' },
  });
  for (const [i, text] of [' quick', ' brown', ' fox'].entries())
    await tell('conversation', {
      type: 'changes',
      n: i + 1,
      ops: [['a', ['text'], text]],
    });
  await tell('models', { type: 'snapshot', n: 0, value: {} });
  expect(reply).toBe('The quick brown fox');
});
