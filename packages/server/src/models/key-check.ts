import { EXA } from './exa';
import { models } from './registry';

/*
 * Asks a provider whether it knows a key, before it's saved. Listing models is
 * free, and most providers answer it only with a key. Some show the list to
 * anyone, so a bad key passes there, as it does with no list at all.
 */

// How providers word a refused key. The status alone doesn't tell: xAI and
// Google answer 400 to an unknown key, and OpenAI 401 to a good one that may
// not list models. So only these words refuse a key.
const REFUSED =
  /(invalid|incorrect|wrong)[ _]?(x-)?api[ _-]?key|api[ _-]?key[^.]{0,40}(invalid|not valid|expired)|authentication_error|token expired or incorrect|user not found/i;

function ask(id: string, key: string, signal: AbortSignal) {
  // An empty search: Exa refuses it before it costs anything.
  if (id === EXA)
    return fetch('https://api.exa.ai/search', {
      method: 'POST',
      headers: { 'x-api-key': key, 'content-type': 'application/json' },
      body: '{}',
      signal,
    });
  const model = models.getProvider(id)?.getModels()[0];
  // Azure's address is the user's own, and Cloudflare's has blanks to fill.
  if (!model?.baseUrl || model.baseUrl.includes('{')) return;
  const { api, baseUrl } = model;
  const anthropic = api === 'anthropic-messages';
  const root =
    anthropic || api === 'mistral-conversations' ? `${baseUrl}/v1` : baseUrl;
  const headers: Record<string, string> = anthropic
    ? { 'x-api-key': key, 'anthropic-version': '2023-06-01' }
    : api === 'google-generative-ai'
      ? { 'x-goog-api-key': key }
      : { authorization: `Bearer ${key}` };
  // OpenRouter lists its models to anyone, but describes a key only to itself.
  return fetch(`${root}/${id === 'openrouter' ? 'key' : 'models'}`, {
    headers,
    signal,
  });
}

/**
 * Whether the provider clearly refuses the key. Anything else, such as no
 * answer, isn't a refusal. The answer can quote the key, so it stays here.
 */
export async function refusesKey(id: string, key: string, signal: AbortSignal) {
  try {
    const response = await ask(
      id,
      key,
      AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    );
    return (
      (response?.status === 400 || response?.status === 401) &&
      REFUSED.test(await response.text())
    );
  } catch {
    return false;
  }
}
