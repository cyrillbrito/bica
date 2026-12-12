import type { Check } from '@bica/ui/text-field/TextField';

// What each provider's keys start with, to catch a key pasted in the wrong
// place. A different start only hints: formats change.
const KEY_PREFIX: Record<string, string> = {
  anthropic: 'sk-ant-',
  openai: 'sk-',
  openrouter: 'sk-or-',
  // A project key; Composio's consumer keys (ck_) only reach its MCP server.
  composio: 'ak_',
};

/** An API key: one word, long enough, and the provider's usual start. */
export function checkKey(provider: string, name: string) {
  return (value: string): Check => {
    const key = value.trim();
    if (/\s/.test(key)) return { error: 'A key has no spaces in it' };
    if (key.length < 20) return { error: 'Too short for a key' };
    const prefix = KEY_PREFIX[provider];
    if (prefix && !key.startsWith(prefix))
      return { ok: true, note: `${name} keys usually start with ${prefix}` };
    return { ok: true };
  };
}
