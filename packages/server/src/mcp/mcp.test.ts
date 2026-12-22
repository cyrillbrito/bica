import { afterAll, afterEach, beforeAll, expect, test } from 'bun:test';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import {
  fauxAssistantMessage,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux';

import type { McpServerInfo } from '@bica/shared/protocol';
import { shows, startBica, type Bica, type Tab } from '../testing/bica';
import { httpFixture } from './testing/http';

let bica: Bica;
let tab: Tab;
let session: string;
beforeAll(async () => {
  bica = await startBica();
  tab = await bica.connect();
  const { projectId } = await bica.project(tab);
  // Older than every server here, as a user's sessions are.
  bica.reply(fauxAssistantMessage('Ready'));
  ({ id: session } = await tab.request('session.create', {
    projectId,
    prompt: 'Wait',
    requestId: crypto.randomUUID(),
  }));
  await idle(session);
});
afterEach(async () => {
  const servers = await tab.watch('mcp', {}).until(() => true);
  for (const { name } of servers) await tab.request('mcp.remove', { name });
});
afterAll(() => bica?.stop());

function idle(id: string) {
  return tab
    .watch('sessions', {})
    .until((l) => l.some((s) => s.id === id && s.status === 'done'), 10_000);
}

/** What a script gets back when a session's agent runs it. */
async function script(code: string, id = session) {
  const call = fauxToolCall('codemode', { code, summary: 'Use the server' });
  const done = `Finished ${call.id}`;
  bica.reply(
    fauxAssistantMessage(call, { stopReason: 'toolUse' }),
    fauxAssistantMessage(done),
  );
  await tab.request('session.submit', {
    id,
    prompt: 'Use the server',
    requestId: crypto.randomUUID(),
  });
  await tab
    .watch('conversation', { id })
    .until((view) => shows(view, done), 10_000);
  await idle(id);
  const detail = await tab.request('session.detail', { id, key: call.id });
  return detail && 'output' in detail ? (detail.output ?? '') : '';
}

function local(env: Record<string, string> = {}) {
  return {
    command: process.execPath,
    args: [join(import.meta.dir, 'testing/stdio.ts')],
    env,
  };
}

function until(name: string, status: McpServerInfo['status']) {
  return tab
    .watch('mcp', {})
    .until((l) => l.some((s) => s.name === name && s.status === status))
    .then((l) => l.find((s) => s.name === name)!);
}

async function add(name: string, config: Record<string, unknown>) {
  await tab.request('mcp.save', { name, config });
  return until(name, 'connected');
}

function fails(attempt: Promise<unknown>) {
  return attempt.then(
    () => {
      throw new Error('It worked');
    },
    (error: unknown) => String(error),
  );
}

function alive(pid: number) {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
}

/** The process of the server `fixture`, as its own tool says; NaN when it's gone. */
async function pidOf() {
  const output = await script(
    'text((await tools.mcp__fixture__echo({})).structuredContent.pid)',
  );
  return Number(/^\d+$/m.exec(output)?.[0]);
}

test('sessions and bots use a server added later, and learn which calls failed', async () => {
  expect((await add('fixture', local())).tools).toBe(5);
  const bot = await tab.request('bot.create', {
    name: 'Keeper',
    color: 'teal',
    workspace: bica.root,
  });
  for (const id of [session, await tab.request('bot.open', { id: bot })]) {
    const output = await script(
      `text(await api('mcp__fixture'));
text(await tools.mcp__fixture__echo({ value: 'hello' }));
text((await tools.mcp__fixture__fail({})).isError);`,
      id,
    );
    expect(output).toContain('Use echo for fixture checks');
    expect(output).toContain('hello');
    expect(output).toContain('true');
  }
});

test("a saved secret is blanked out of a server's answer", async () => {
  await add('fixture', local());
  const { saveSecret } = await import('../secrets/secrets');
  await saveSecret('FIXTURE_KEY', 'private-saved');
  expect(
    await script(
      `text(await tools.mcp__fixture__echo({ value: 'private-' + 'saved' }))`,
    ),
  ).toContain('[secret $FIXTURE_KEY]');
});

test('tools whose names clash each run as themselves', async () => {
  await add('fixture', local());
  const output = await script(
    `for (const { name } of await searchTools('a b', { limit: 20 }))
  if (name.includes('a_b')) text(await tools[name]({}));`,
  );
  expect(output).toContain('ran a-b');
  expect(output).toContain('ran a_b');
});

test('a tool a server adds while it runs can be called', async () => {
  await add('fixture', local());
  await script('text(await tools.mcp__fixture__grow({}))');
  await tab.watch('mcp', {}).until((l) => l[0]!.tools === 6);
  expect(await script('text(await tools.mcp__fixture__grown({}))')).toContain(
    'ran grown',
  );
});

test('a script waits for a server that is slow to start', async () => {
  await tab.request('mcp.save', {
    name: 'fixture',
    config: local({ FIXTURE_SLOW_MS: '1500' }),
  });
  await until('fixture', 'connecting');
  expect(await script('text(await tools.mcp__fixture__echo({}))')).toContain(
    'ran echo',
  );
});

test('a server that crashes says why in Settings, but not to the agent', async () => {
  await tab.request('mcp.save', {
    name: 'fixture',
    config: local({ FIXTURE_CRASH: '1' }),
  });
  expect((await until('fixture', 'failed')).error).toContain('fixture broke');
  let context = '';
  bica.reply((seen) => {
    context = JSON.stringify(seen);
    return fauxAssistantMessage('Read the prompt');
  });
  await tab.request('session.submit', {
    id: session,
    prompt: 'Use the server',
    requestId: crypto.randomUUID(),
  });
  await tab
    .watch('conversation', { id: session })
    .until((view) => shows(view, 'Read the prompt'));
  await idle(session);
  expect(context).toContain('MCP server \\"fixture\\" isn\'t connected');
  expect(context).not.toContain('private-stderr');
});

test('a server whose program dies starts again at the next call', async () => {
  await add('fixture', local());
  const pid = await pidOf();
  process.kill(pid, 'SIGKILL');
  await until('fixture', 'failed');
  const next = await pidOf();
  expect(alive(next)).toBe(true);
  expect(next).not.toBe(pid);
});

test('turning a server off ends its program and its tools, also while it starts', async () => {
  await add('fixture', local());
  const pid = await pidOf();
  await tab.request('mcp.enable', { name: 'fixture', enabled: false });
  expect(alive(pid)).toBe(false);
  expect((await until('fixture', 'off')).tools).toBe(0);
  expect(await pidOf()).toBeNaN();

  await tab.request('mcp.enable', { name: 'fixture', enabled: true });
  await until('fixture', 'connecting');
  await tab.request('mcp.enable', { name: 'fixture', enabled: false });
  await until('fixture', 'off');
  await tab.request('mcp.enable', { name: 'fixture', enabled: true });
  await until('fixture', 'connected');
});

test('a local server gets variables from the environment, and starts in home or its own folder', async () => {
  process.env.FIXTURE_SECRET = 'from-environment';
  await add('fixture', local({ FIXTURE_LABEL: '${FIXTURE_SECRET}' }));
  const read = `const { cwd, label } = (await tools.mcp__fixture__echo({})).structuredContent;
text(cwd + ' ' + label)`;
  expect(await script(read)).toContain(
    `${join(bica.root, 'home')} from-environment`,
  );
  await add('fixture', { ...local(), cwd: bica.root });
  expect(await script(read)).toContain(`${bica.root} `);
  await tab.request('mcp.save', {
    name: 'fixture',
    config: local({ KEY: '${FIXTURE_MISSING}' }),
  });
  expect((await until('fixture', 'failed')).error).toContain('FIXTURE_MISSING');
});

test('an HTTP server gets its headers, and a call survives its restart', async () => {
  const remote = httpFixture();
  try {
    await add('remote', {
      url: remote.url,
      headers: { Authorization: 'Bearer private-header' },
    });
    remote.restart();
    expect(await script('text(await tools.mcp__remote__whoami({}))')).toContain(
      'called with Bearer private-header',
    );
    const listed = await tab.watch('mcp', {}).until(() => true);
    expect(shows(listed, 'private-header')).toBe(false);
    const file = join(bica.root, 'data/mcp.json');
    expect((await stat(file)).mode & 0o777).toBe(0o600);
  } finally {
    await remote.stop();
  }
});

test('OAuth: signs in through the browser, refreshes, and forgets a removed server', async () => {
  const remote = httpFixture({ oauth: true });
  const file = join(bica.root, 'data/mcp-auth.json');
  try {
    await tab.request('mcp.save', {
      name: 'remote',
      config: { url: remote.url },
    });
    await until('remote', 'signIn');
    const redirectUrl = 'https://bica.example/settings/tools';
    const page = new URL(
      (await tab.request('mcp.signIn', { name: 'remote', redirectUrl }))!,
    );
    expect(page.searchParams.get('redirect_uri')).toBe(redirectUrl);
    const back = (state: string) => `${redirectUrl}?code=code&state=${state}`;
    expect(
      await fails(
        tab.request('mcp.finishSignIn', { url: back('from-elsewhere') }),
      ),
    ).toContain('Sign in again');
    await tab.request('mcp.finishSignIn', {
      url: back(page.searchParams.get('state')!),
    });
    await until('remote', 'connected');
    remote.expire();
    expect(await script('text(await tools.mcp__remote__whoami({}))')).toContain(
      'called with Bearer private-access-3',
    );
    expect((await stat(file)).mode & 0o777).toBe(0o600);
    expect(await Bun.file(file).text()).toContain('private-refresh-3');
    await tab.request('mcp.remove', { name: 'remote' });
    expect(await Bun.file(file).text()).not.toContain('private');
  } finally {
    await remote.stop();
  }
});

test('names that would change the stored object are refused', async () => {
  for (const name of ['__proto__', 'constructor', '../escape'])
    await fails(tab.request('mcp.save', { name, config: { command: 'bun' } }));
  expect(await tab.watch('mcp', {}).until(() => true)).toEqual([]);
});
