import { expect, test } from 'bun:test';
import { builtinModels } from '@earendil-works/pi-ai/providers/all';

import { BOT_MODEL, DEFAULT_MODELS } from '@bica/shared/default-models';
import { onByDefault } from '@bica/shared/models';

test('every default model exists in the installed catalog, and a session starts on one that is on', () => {
  const models = builtinModels();
  const wrong: string[] = [];
  const check = (provider: string, id: string) => {
    if (!models.getModel(provider, id)) wrong.push(`${provider}/${id}`);
  };
  check(BOT_MODEL.provider, BOT_MODEL.modelId);
  for (const [provider, { start, on = [] }] of Object.entries(DEFAULT_MODELS)) {
    for (const id of on) check(provider, id);
    if (!start) continue;
    check(provider, start);
    if (!onByDefault(`${provider}/${start}`))
      wrong.push(`${provider}/${start} is off`);
  }
  expect(wrong).toEqual([]);
});
