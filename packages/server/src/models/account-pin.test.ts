import { afterAll, beforeAll, test } from 'bun:test';
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux';

import { shows, startBica, type Bica } from '../testing/bica';

let bica: Bica;
beforeAll(async () => {
  bica = await startBica();
});
afterAll(() => bica?.stop());

test('the account picked under Via answers the session, and Auto goes back to the first', async () => {
  const plan = await bica.provider('plan');
  const { addExtraAccount } = await import('./registry');
  const { credentials } = await import('./credentials');
  addExtraAccount('plan:2');
  await credentials.modify('plan:2', async () => ({
    type: 'api_key',
    key: 'second-key',
  }));
  // Each answer says which account's key sent it.
  const answer = (_: unknown, options?: { apiKey?: string }) =>
    fauxAssistantMessage(
      options?.apiKey === 'second-key' ? 'from the second' : 'from the first',
    );
  plan.reply(answer, answer);

  const tab = await bica.connect();
  const { projectId } = await bica.project(tab);
  const model = { provider: 'plan', modelId: 'faux-1' };
  const { id } = await tab.request('session.create', {
    projectId,
    prompt: 'Who are you?',
    requestId: crypto.randomUUID(),
    choice: { model, thinkingLevel: 'off', account: 'plan:2' },
  });
  const conversation = tab.watch('conversation', { id });
  await conversation.until((c) => shows(c, 'from the second'));
  await tab
    .watch('sessions', {})
    .until((list) => list.some((s) => s.id === id && s.account === 'plan:2'));

  await tab.request('session.configure', { id, model, thinkingLevel: 'off' });
  await tab.request('session.submit', {
    id,
    prompt: 'And now?',
    requestId: crypto.randomUUID(),
  });
  await conversation.until((c) => shows(c, 'from the first'));
});
