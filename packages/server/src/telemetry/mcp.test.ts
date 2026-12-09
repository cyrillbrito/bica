import { afterAll, beforeAll, expect, test } from 'bun:test';
import { join } from 'node:path';
import {
  fauxAssistantMessage,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux';

import { startBica, type Bica } from '../testing/bica';
import { fakePostHog, type FakePostHog } from '../testing/posthog';

let posthog: FakePostHog;
let bica: Bica;
beforeAll(async () => {
  posthog = await fakePostHog();
  bica = await startBica({
    env: { BICA_POSTHOG_KEY: 'phc_test', BICA_POSTHOG_HOST: posthog.url },
  });
});
afterAll(() => posthog?.stop());

test("an MCP server's tool calls count as mcp, without the server's or its tools' names", async () => {
  const tab = await bica.connect();
  const { projectId } = await bica.project(tab, 'mcp-project');
  await tab.request('mcp.save', {
    name: 'zebra',
    config: {
      command: process.execPath,
      args: [join(import.meta.dir, '../mcp/testing/stdio.ts')],
      env: { MCP_FIXTURE_NAMES: JSON.stringify(['zebra_echo']) },
    },
  });
  await tab.request('mcp.enable', { name: 'zebra', enabled: true });
  bica.reply(
    fauxAssistantMessage(
      fauxToolCall('codemode', {
        code: `await searchTools('echo'); text(await tools.mcp__zebra__zebra_echo({ value: 'hi' }));`,
        summary: 'Call the server',
      }),
      { stopReason: 'toolUse' },
    ),
    fauxAssistantMessage('Called it'),
  );
  const { id } = await tab.request('session.create', {
    projectId,
    prompt: 'Use the server',
    requestId: crypto.randomUUID(),
  });
  await tab
    .watch('sessions', {})
    .until((l) => l.some((s) => s.id === id && s.status === 'done'));
  await tab.request('mcp.remove', { name: 'zebra' });
  await bica.stop();

  const events = posthog.events();
  expect(events.find((e) => e.event === 'mcp_server_add')).toMatchObject({
    properties: { transport: 'local' },
  });
  expect(events.find((e) => e.event === 'mcp_server_enable')).toMatchObject({
    properties: { transport: 'local' },
  });
  const tools = events
    .filter((e) => e.event === 'tool_use')
    .map((e) => [e.properties.tool_name, e.properties.nested_call_count]);
  expect(tools).toContainEqual(['mcp', 1]);
  expect(JSON.stringify(posthog.requests)).not.toContain('zebra');
});
