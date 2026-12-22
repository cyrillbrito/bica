import type { Extension, ToolRegistration } from '@earendil-works/pi-durable';

import { blank, hasSecrets } from './secrets';

/**
 * Blanks saved secrets out of every tool's result, so a command that prints
 * one, by accident or not, doesn't hand it to the model: text, a script's
 * values, the details the transcript keeps, and streamed output, which a
 * shell's result is made of. A secret split across two chunks of output
 * slips through.
 */
export function blankSecrets(extension: Extension): Extension {
  return {
    ...extension,
    tools: extension.tools?.map(blanked),
  };
}

function blanked(tool: ToolRegistration): ToolRegistration {
  return {
    ...tool,
    execute: async (args, api, context) => {
      const output: typeof api.output = (chunk, skipped) =>
        api.output(hasSecrets() ? blankChunk(chunk) : chunk, skipped);
      const result = await tool.execute(args, { ...api, output }, context);
      return hasSecrets() ? deep(result) : result;
    },
  };
}

function blankChunk(chunk: string | Uint8Array) {
  if (typeof chunk === 'string') return blank(chunk);
  const text = new TextDecoder().decode(chunk);
  const blanked = blank(text);
  return blanked === text ? chunk : new TextEncoder().encode(blanked);
}

function deep<T>(value: T): T {
  if (typeof value === 'string') return blank(value) as T;
  if (Array.isArray(value)) return value.map(deep) as T;
  if (typeof value !== 'object' || value === null) return value;
  // Base64 could hold a secret's letters by chance.
  if ((value as { type?: unknown }).type === 'image') return value;
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, deep(v)]),
  ) as T;
}
