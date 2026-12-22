import type { ExaResponse } from './web';

// Exa's hosted MCP server answers search and fetch without a key, up to a
// free limit, so the web works before anyone adds one (docs/tools.md).
// https://exa.ai/docs/reference/exa-mcp
const URL =
  'https://mcp.exa.ai/mcp?tools=web_search_advanced_exa,web_fetch_exa';

const ADD_KEY =
  "Tell the user they can add a free Exa key in Bica under Settings → Tools → Web access. Don't retry.";

// What one fetch returns at most, split between its pages.
const FETCH_BUDGET = 40_000;

type Reply = {
  result?: { content?: { text?: string }[]; isError?: boolean };
  error?: { message?: string };
};

// Exa takes about three requests a second without a key, and says how many
// seconds to wait. A long wait means a bigger limit, so it isn't waited out.
const TRIES = 4;
const LONGEST_WAIT = 5;

async function call(
  name: string,
  args: object,
  signal: AbortSignal | undefined,
  tries = TRIES,
): Promise<string> {
  const timeout = AbortSignal.timeout(60_000);
  const response = await fetch(URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: args },
    }),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  const body = await response.text();
  if (response.status === 429) {
    const wait = Number(response.headers.get('retry-after') ?? Infinity);
    if (tries > 1 && wait <= LONGEST_WAIT) {
      await Bun.sleep((wait + Math.random()) * 1000);
      signal?.throwIfAborted();
      return call(name, args, signal, tries - 1);
    }
    throw new Error(`The free web search limit is used up for now. ${ADD_KEY}`);
  }
  // Without a key, Exa also refuses IPv6 and proxied connections.
  if (!response.ok)
    throw new Error(
      `Exa refused a request without a key (${response.status}): ${body.slice(0, 200)}. ${ADD_KEY}`,
    );
  const data = body.split('\n').findLast((line) => line.startsWith('data: '));
  const reply = JSON.parse(data ? data.slice(6) : body) as Reply;
  const text = (reply.result?.content ?? [])
    .map((c) => c.text ?? '')
    .join('\n');
  if (reply.error || reply.result?.isError) {
    const why = reply.error?.message ?? text;
    throw new Error(`Exa failed: ${why.slice(0, 300)}`);
  }
  return text;
}

export async function searchFree(
  body: {
    query: string;
    numResults: number;
    includeDomains?: string[];
    excludeDomains?: string[];
    startPublishedDate?: string;
  },
  signal: AbortSignal | undefined,
): Promise<ExaResponse> {
  const text = await call(
    'web_search_advanced_exa',
    { ...body, type: 'auto', enableHighlights: true },
    signal,
  );
  // Finding nothing is a sentence instead of JSON.
  return text.startsWith('{') ? (JSON.parse(text) as ExaResponse) : {};
}

/** Pages as text, each under its title, with a line for each that failed. */
export function fetchFree(urls: string[], signal: AbortSignal | undefined) {
  return call(
    'web_fetch_exa',
    { urls, maxCharacters: Math.floor(FETCH_BUDGET / urls.length) },
    signal,
  );
}
