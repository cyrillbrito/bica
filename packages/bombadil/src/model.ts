// The model that answers during a run: a fake one by default, or a real one
// with `--model`. Both stop at a number of calls, since random clicks can
// start many runs.
import {
  createAssistantMessageEventStream,
  type Context,
  type MutableModels,
} from '@earendil-works/pi-ai';
import {
  fauxAssistantMessage,
  fauxText,
  fauxToolCall,
  type FauxResponseFactory,
} from '@earendil-works/pi-ai/providers/faux';
import { lastAsked } from '@bica/server/src/testing/bica';

import { SOCKET } from './summary';

/** Signed in with a made-up key, and answers at once, unlike `FAKE`. */
export const INSTANT = { provider: 'openai', modelId: 'faux-1' };

// Prompts the fake model knows, which leave a session in one state each.
// fixtures.ts sends them.
export const PROMPTS = {
  done: 'Fix the login page',
  working: 'Migrate the database',
  asks: 'Pick a colour for the logo',
  fails: 'Deploy the site',
  long: 'Explain part',
  leads: 'Lead the release',
  child: 'Write the changelog',
};

const LONG_REPLY = `## How it fits together

The server owns the data, and the browser shows it. A [link](https://example.com), some \`inline code\`, and **bold** text.

${'A paragraph that goes on for a while, so it wraps onto more lines on a narrow screen. '.repeat(4)}

| File | Lines | What it does |
| --- | ---: | --- |
| src/server.ts | 120 | Answers requests |
| src/a-rather-long-file-name-without-any-spaces.ts | 7 | Adds numbers |

\`\`\`ts
export const aVeryLongLine = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'].join(', ');
\`\`\`
`;

/** Resolves after `ms`, or at once when the run is stopped. */
async function pause(ms: number, signal?: AbortSignal) {
  if (signal?.aborted) return;
  await new Promise<void>((done) => {
    const timer = ms === Infinity ? undefined : setTimeout(done, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      done();
    });
  });
}

function use(tool: string, args: Parameters<typeof fauxToolCall>[1]) {
  return fauxAssistantMessage(fauxToolCall(tool, args), {
    stopReason: 'toolUse',
  });
}

let calls = 0;

/** Answers any prompt, sometimes with a tool call or a form first. */
export const fakeModel: FauxResponseFactory = async (context, options) => {
  const { role, text } = lastAsked(context as Context);
  // A child's prompt starts with who sent it.
  const asked = (prompt: string) =>
    role === 'user' && text.replace(/^\[[^\]]*\] /, '').startsWith(prompt);
  if (asked(PROMPTS.long)) return fauxAssistantMessage(LONG_REPLY);
  if (asked(PROMPTS.fails))
    return fauxAssistantMessage('', {
      stopReason: 'error',
      errorMessage: '401 The key is not valid',
    });
  if (asked(PROMPTS.asks)) return ask('Which colour?');
  if (asked(PROMPTS.leads))
    return use('session_start', {
      prompt: PROMPTS.child,
      summary: 'Start a child session',
    });

  const n = calls++;
  await pause(
    asked(PROMPTS.working) ? Infinity : [50, 400, 1500][n % 3]!,
    options?.signal,
  );
  if (options?.signal?.aborted)
    return fauxAssistantMessage('', {
      stopReason: 'aborted',
      errorMessage: 'Request was aborted',
    });
  if (role === 'toolResult') return fauxAssistantMessage('Done with the tool.');
  if (n % 5 === 3)
    return fauxAssistantMessage(
      [
        fauxText('I’ll look around first.'),
        ...[
          ['date >> made.txt; ls', 'List files'],
          ['sleep 2; seq 200', 'Count'],
          ['cat missing.txt', 'Read a missing file'],
        ]
          .slice(0, 1 + (n % 3))
          .map(([command, summary]) =>
            fauxToolCall('bash', { command: command!, summary: summary! }),
          ),
      ],
      { stopReason: 'toolUse' },
    );
  // Long enough to be clicked on while it streams.
  if (n % 2) return fauxAssistantMessage(LONG_REPLY);
  if (n % 7 === 5) return ask('Which one?');
  return fauxAssistantMessage(
    `Answer ${n}.\n\n- one\n- two\n\n\`\`\`ts\nconst x = ${n};\n\`\`\``,
  );
};

function ask(question: string) {
  return use('ask', {
    summary: 'Ask the user',
    questions: [{ question, options: [{ label: 'Red' }, { label: 'Blue' }] }],
  });
}

/** Fails every model call after the first `max`. The fixtures' model is free. */
export function capCalls(models: MutableModels, max: number) {
  let made = 0;
  const stream = models.streamSimple.bind(models);
  models.streamSimple = (model, context, options) => {
    if (model.provider === INSTANT.provider)
      return stream(model, context, options);
    if (made < max) {
      made++;
      return stream(model, context, options);
    }
    const out = createAssistantMessageEventStream();
    const error = {
      ...fauxAssistantMessage('', {
        stopReason: 'error',
        errorMessage: `The run's ${max} model calls are used up`,
      }),
      api: model.api,
      provider: model.provider,
      model: model.id,
    };
    out.push({ type: 'error', reason: 'error', error });
    out.end(error);
    return out;
  };
  return { made: () => made };
}

/**
 * Sends Claude's calls to the gateway (gateway.ts), which adds the sign-in.
 * Only `modelId` can be picked.
 */
export function useGateway(models: MutableModels, modelId: string) {
  const port = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    idleTimeout: 0,
    fetch: (req) => {
      const { pathname, search } = new URL(req.url);
      return fetch(`http://gateway${pathname}${search}`, {
        unix: SOCKET,
        method: req.method,
        headers: req.headers,
        body: req.body,
        signal: req.signal,
      });
    },
  }).port;
  const claude = models.getProvider('anthropic')!;
  const only = claude.getModels().filter((m) => m.id === modelId);
  if (!only.length) throw new Error(`Claude has no model ${modelId}`);
  models.setProvider({
    ...claude,
    getModels: () => only,
    getAllModels: () => only,
    auth: {
      apiKey: {
        name: 'Claude',
        // It looks like a plan's token, so requests take the shape of one.
        resolve: async () => ({
          auth: {
            apiKey: 'sk-ant-oat-none',
            baseUrl: `http://127.0.0.1:${port}`,
          },
        }),
      },
    },
  });
}
