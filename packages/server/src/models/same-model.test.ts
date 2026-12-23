import { expect, test } from 'bun:test';
import { builtinModels } from '@earendil-works/pi-ai/providers/all';

import { sameModelKey } from '@bica/shared/models';

// pi-ai's catalog, the models the picker can list.
const all = builtinModels().getAllModels();

test('one model through several providers is one entry, and different models stay apart', () => {
  // Opus 4.7 from Anthropic, OpenRouter, Vercel, and Bedrock's regions.
  const opus = new Set(
    all
      .filter((m) => /opus.4.7$|opus-4-7(-v\d)?$/.test(m.id))
      .map((m) => sameModelKey(m.id)),
  );
  expect([...opus]).toEqual(['claude-opus-4-7']);

  // Within one provider only names for the same model share an entry: the
  // same id, an alias and its dated snapshot, or an id with and without its
  // vendor. Anything else would hide a model from the picker.
  const same = (a: string, b: string) =>
    a === b ||
    /^-\d{8}$/.test(b.slice(a.length)) ||
    a.endsWith(`/${b}`) ||
    b.endsWith(`/${a}`);
  for (const provider of new Set(all.map((m) => m.provider))) {
    // Bedrock lists one model once per region: those are meant to match.
    if (provider === 'amazon-bedrock') continue;
    const keys = new Map<string, string>();
    for (const { id } of all.filter((m) => m.provider === provider)) {
      const first = keys.get(sameModelKey(id));
      if (first && !same(first, id))
        expect(`${first} and ${id}`).toBe('different entries');
      keys.set(sameModelKey(id), id);
    }
  }
});
