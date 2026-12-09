import { afterAll, beforeAll, expect, test } from 'bun:test';
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux';

import { toMessages } from '@bica/shared/transcript';
import { shows, startBica, type Bica } from '../testing/bica';

let bica: Bica;
beforeAll(async () => {
  bica = await startBica();
});
afterAll(() => bica?.stop());

function failure(errorMessage: string) {
  return fauxAssistantMessage('', { stopReason: 'error', errorMessage });
}

test('a dropped connection the run retried leaves no error, and Retry answers a failed run', async () => {
  const tab = await bica.connect();
  bica.reply(
    failure('Connection error.: read ECONNRESET'),
    fauxAssistantMessage('Back online'),
  );
  const { projectId } = await bica.project(tab);
  const { id } = await tab.request('session.create', {
    projectId,
    prompt: 'Hello',
    requestId: crypto.randomUUID(),
  });
  const conversation = tab.watch('conversation', { id });
  const errors = (c: Parameters<typeof toMessages>[0] | null) =>
    c ? toMessages(c).filter((m) => m.kind === 'error') : [];

  const recovered = await conversation.until((c) => shows(c, 'Back online'));
  expect(errors(recovered)).toEqual([]);

  // Not retried by the run, so it fails at once.
  bica.reply(failure('400 invalid request'));
  await tab.request('session.submit', {
    id,
    prompt: 'Again',
    images: [],
    requestId: crypto.randomUUID(),
  });
  const failed = await conversation.until((c) =>
    errors(c).some((m) => m.kind === 'error' && m.canRetry),
  );
  expect(errors(failed)).toHaveLength(1);

  bica.reply(fauxAssistantMessage('Answered on retry'));
  await tab.request('session.retry', { id });
  const answered = await conversation.until((c) =>
    shows(c, 'Answered on retry'),
  );
  expect(errors(answered)).toEqual([]);
});
