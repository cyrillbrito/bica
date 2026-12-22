import { afterAll, beforeAll, expect, test } from 'bun:test';
import { homedir } from 'node:os';
import {
  fauxAssistantMessage,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux';

import { startBica, type Bica, type Tab } from '../testing/bica';
import { fakePostHog, type FakePostHog } from '../testing/posthog';

// Before startBica points HOME at a scratch folder.
const home = homedir();
const PROMPT = 'Look for the word zebra-prompt in the files';

let posthog: FakePostHog;
let bica: Bica;
beforeAll(async () => {
  posthog = await fakePostHog();
  bica = await startBica({
    env: { BICA_POSTHOG_KEY: 'phc_test', BICA_POSTHOG_HOST: posthog.url },
  });
});
afterAll(() => posthog?.stop());

function call(name: string, args: Record<string, unknown>) {
  return fauxAssistantMessage(
    fauxToolCall(name, { summary: 'Look around', ...args }),
    { stopReason: 'toolUse' },
  );
}

async function run(tab: Tab, projectId: string, status: string) {
  const { id } = await tab.request('session.create', {
    projectId,
    prompt: PROMPT,
    requestId: crypto.randomUUID(),
  });
  await tab
    .watch('sessions', {})
    .until((l) => l.some((s) => s.id === id && s.status === status));
}

test("runs reach PostHog as counts of turns, tools, and errors, without the session's words, arguments, or paths", async () => {
  const tab = await bica.connect();
  const { projectId, cwd } = await bica.project(tab, 'zebra-project');
  const failing = { command: 'echo zebra-argument; exit 3' };
  bica.reply(
    call('bash', failing),
    call('bash', failing),
    // Pi Durable answers a tool that doesn't exist with an error itself.
    call('zebra_tool', {}),
    call('codemode', {
      code: 'console.log((await tools.bash({ command: "echo zebra-nested" })).output)',
    }),
    fauxAssistantMessage('zebra-reply: nothing found'),
  );
  await run(tab, projectId, 'done');
  // A run that asks the user waits for them.
  bica.reply(
    call('ask', {
      wait: true,
      questions: [
        {
          question: 'Which zebra?',
          options: [{ label: 'Plains' }, { label: 'Mountain' }],
        },
      ],
    }),
  );
  await run(tab, projectId, 'waiting');
  await bica.stop();

  const events = posthog.events();
  const runs = events.filter((e) => e.event === 'run_end');
  expect(runs.map((e) => e.properties.outcome)).toEqual(['done', 'waiting']);
  const done = runs[0]!.properties;
  expect(done).toMatchObject({
    agent: 'coding',
    // The test's own model isn't one of pi-ai's.
    model_provider: 'custom',
    model_id: 'custom',
    turn_count: 5,
  });

  // The first run's three tools, then the second's `ask`.
  const tools = events
    .filter((e) => e.event === 'tool_use')
    .map(({ properties: p }) => [p.tool_name, p.call_count, p.error_count])
    .sort(([a], [b]) => String(a).localeCompare(String(b)));
  expect(tools).toEqual([
    ['ask', 1, 0],
    ['bash', 3, 2],
    ['codemode', 1, 0],
    ['other', 1, 1],
  ]);

  const sent = JSON.stringify(posthog.requests);
  expect(sent).not.toContain('zebra');
  expect(sent).not.toContain(cwd);
  expect(sent).not.toContain(bica.root);
  expect(sent).not.toContain(home);
});
