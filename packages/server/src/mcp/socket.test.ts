import { afterAll, beforeAll, expect, test } from 'bun:test';
import { join } from 'node:path';
import {
  fauxAssistantMessage,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux';

import { shows, startBica, type Bica } from '../testing/bica';

let bica: Bica;
beforeAll(async () => {
  bica = await startBica();
});
afterAll(() => bica?.stop());

function refusal(attempt: Promise<unknown>) {
  return attempt.then(
    () => null,
    (error: unknown) =>
      error instanceof Error ? error.message : String(error),
  );
}

function script(code: string) {
  return fauxAssistantMessage(
    fauxToolCall('codemode', { code, summary: 'Use fixture MCP tools' }),
    { stopReason: 'toolUse' },
  );
}

test('saving MCP credentials keeps them on disk but hides them from every browser and disables the server', async () => {
  const tab = await bica.connect();
  const configs = {
    local: {
      command: 'bun',
      args: ['--verbose'],
      env: { TOKEN: 'private-env', HOME_TOKEN: '${HOME_TOKEN}' },
    },
    remote: {
      url: 'https://mcp.example.com/mcp',
      headers: { Authorization: 'Bearer private-header' },
      oauth: { clientSecret: 'private-client-secret' },
    },
  };
  for (const [name, config] of Object.entries(configs)) {
    await tab.request('mcp.save', { name, config });
    await tab.request('mcp.enable', { name, enabled: true });
    const visible = (await tab.request('mcp.list', {})).servers.find(
      (s) => s.name === name,
    )!;
    expect(visible.enabled).toBe(true);
    await tab.request('mcp.save', { name, config: visible.config });
  }
  const another = await bica.connect();
  const listed = await another.request('mcp.list', {});
  for (const name of Object.keys(configs))
    expect(listed.servers.find((s) => s.name === name)?.enabled).toBe(false);
  for (const secret of [
    'private-env',
    'private-header',
    'private-client-secret',
  ])
    expect(shows(listed, secret)).toBe(false);
  // A variable reference holds no secret, so it shows for editing.
  expect(listed.servers.find((s) => s.name === 'local')?.config.env).toEqual({
    TOKEN: '<redacted>',
    HOME_TOKEN: '${HOME_TOKEN}',
  });
  const saved = await Bun.file(join(bica.root, 'data', 'mcp.json')).text();
  for (const secret of [
    'private-env',
    'private-header',
    'private-client-secret',
  ])
    expect(saved).toContain(secret);
  for (const name of Object.keys(configs))
    await tab.request('mcp.remove', { name });
});

test('names that would change the stored object or the tool names cannot be saved', async () => {
  const tab = await bica.connect();
  for (const name of ['__proto__', 'constructor', 'toString', '../escape']) {
    expect(
      await refusal(
        tab.request('mcp.save', { name, config: { command: 'bun' } }),
      ),
    ).not.toBeNull();
  }
  expect((await tab.request('mcp.list', {})).servers).toEqual([]);
});

test('a foreign OAuth callback is refused before contacting the MCP service', async () => {
  let contacted = 0;
  const remote = Bun.serve({
    port: 0,
    fetch() {
      contacted++;
      return new Response('Unauthorized', { status: 401 });
    },
  });
  const tab = await bica.connect();
  try {
    await tab.request('mcp.save', {
      name: 'oauth',
      config: { url: `http://127.0.0.1:${remote.port}/mcp` },
    });
    await tab.request('mcp.enable', { name: 'oauth', enabled: true });
    expect(
      await refusal(
        tab.request('mcp.signIn', {
          name: 'oauth',
          redirectUrl: 'https://foreign.example/settings/tools',
        }),
      ),
    ).toContain('origin');
    expect(contacted).toBe(0);
  } finally {
    await tab.request('mcp.remove', { name: 'oauth' });
    await remote.stop(true);
  }
});

test('a session created before MCP is enabled can discover and call its tools in code mode', async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab, 'mcp-caller');
  bica.reply(fauxAssistantMessage('Ready before MCP'));
  const { id } = await tab.request('session.create', {
    projectId: ref.projectId,
    prompt: 'Wait for MCP tools',
    requestId: crypto.randomUUID(),
  });
  const bot = await tab.request('bot.create', {
    name: 'Fixture keeper',
    color: 'teal',
    workspace: ref.cwd,
  });
  const botSession = await tab.request('bot.open', { id: bot });
  const sessions = tab.watch('sessions', {});
  await sessions.until((list) =>
    list.some((s) => s.id === id && s.status === 'done'),
  );
  await tab.request('mcp.save', {
    name: 'fixture',
    config: {
      command: process.execPath,
      args: [join(import.meta.dir, 'testing', 'stdio.ts')],
      env: { MCP_FIXTURE_LABEL: 'socket-workspace' },
    },
  });
  await tab.request('mcp.enable', { name: 'fixture', enabled: true });
  for (const caller of [id, botSession]) {
    bica.reply(
      script(`text(await searchTools('Fixture echo'));
text(await tools.mcp__fixture__echo({value:'socket-echo-proof'}));
text(await tools.mcp__fixture__workspace({}));`),
      fauxAssistantMessage('MCP tools finished'),
    );
    await tab.request('session.submit', {
      id: caller,
      prompt: 'Use the fixture tools',
      requestId: crypto.randomUUID(),
    });
    const conversation = tab.watch('conversation', { id: caller });
    const view = await conversation.until(
      (value) => shows(value, 'MCP tools finished'),
      10000,
    );
    const call = view!.entries
      .flatMap((entry) => entry.model ?? [])
      .filter((message) => message.role === 'assistant')
      .flatMap((message) => message.content)
      .find((block) => block.type === 'toolCall' && block.name === 'codemode');
    expect(call?.type).toBe('toolCall');
    if (call?.type !== 'toolCall') throw new Error('Missing code mode call');
    const detail = await tab.request('session.detail', {
      id: caller,
      key: call.id,
    });
    expect(detail && 'output' in detail && detail.output).toContain(
      'socket-echo-proof',
    );
    expect(detail && 'output' in detail && detail.output).toContain(
      'socket-workspace',
    );
    expect(detail && 'output' in detail && detail.output).toContain(
      view!.docs['pi.agent']!.cwd!,
    );
    await sessions.until((list) =>
      list.some((s) => s.id === caller && s.status === 'done'),
    );
  }
  await tab.request('mcp.enable', { name: 'fixture', enabled: false });
  await tab.request('mcp.remove', { name: 'fixture' });
});
