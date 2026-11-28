import { afterAll, afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, mkdir, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  BACKGROUND_CONTEXT,
  withAbortSignal,
  type Context,
} from '@earendil-works/chord/context';
import { httpFixture } from './testing/http';
import type {
  ToolExecutionApi,
  ToolRegistration,
} from '@earendil-works/pi-durable';

const root = await realpath(await mkdtemp(join(tmpdir(), 'bica-mcp-manager-')));
process.env.BICA_DATA_DIR = join(root, 'data');
const workspaceA = join(root, 'workspace-a');
const workspaceB = join(root, 'workspace-b');
const explicitCwd = join(root, 'server-home');
await Promise.all(
  [workspaceA, workspaceB, explicitCwd, join(workspaceB, 'nested')].map(
    (path) => mkdir(path, { recursive: true }),
  ),
);
const {
  installMcp,
  saveMcp,
  enableMcp,
  prepareMcp,
  listMcp,
  reconnectMcp,
  closeMcp,
  removeMcp,
  mcpNamespaces,
} = await import('./manager');
let registered: ToolRegistration[] = [];
beforeEach(() =>
  installMcp((tools) => {
    registered = tools;
  }),
);

const stdioConfig = {
  command: process.execPath,
  args: [join(import.meta.dir, 'testing/stdio.ts')],
  env: { MCP_FIXTURE_LABEL: 'first' },
};

function tool(suffix: string) {
  const result = registered.find((entry) => entry.name.endsWith(`__${suffix}`));
  if (!result)
    throw new Error(
      `Missing tool ${suffix}: ${registered.map((entry) => entry.name).join(', ')}`,
    );
  return result;
}

function invoke(
  entry: ToolRegistration,
  args: Record<string, unknown> = {},
  cwd = workspaceA,
  context: Context = BACKGROUND_CONTEXT,
) {
  const api = { agent: async () => ({ cwd }) } as unknown as ToolExecutionApi;
  return entry.execute(args, api, context);
}

async function connect(
  name = 'fixture',
  config: Record<string, unknown> = stdioConfig,
) {
  await saveMcp(name, config);
  await enableMcp(name, true);
  await prepareMcp(workspaceA);
  expect(listMcp().servers.find((server) => server.name === name)?.status).toBe(
    'Connected',
  );
}

function alive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

interface WorkspaceResult {
  cwd: string;
  pid: number;
  label: string;
  roots: { roots: { uri: string; name: string }[] };
}

async function workspace(cwd = workspaceA) {
  return (
    (await invoke(tool('workspace'), {}, cwd)).structuredOutput as unknown as {
      structuredContent: WorkspaceResult;
    }
  ).structuredContent;
}

afterEach(async () => {
  await closeMcp();
  for (const server of listMcp().servers) await removeMcp(server.name);
});
afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

test('native tool results retain structured values and images without resolving errors as successes', async () => {
  await connect();
  const success = await invoke(tool('echo'), { value: 'hello' });
  expect(success.structuredOutput).toEqual({
    content: [{ type: 'text', text: 'Readable tool result' }],
    structuredContent: { name: 'echo', value: 'hello' },
  });
  expect(success.output).toEqual([
    { type: 'text', text: 'Readable tool result' },
  ]);
  expect(success.isError).toBe(false);
  const image = await invoke(tool('image'));
  expect(image.output).toEqual([
    { type: 'image', data: 'aW1hZ2U=', mimeType: 'image/png' },
  ]);
  const failure = await invoke(tool('fail'));
  expect(failure.isError).toBe(true);
  expect(failure.structuredOutput).toEqual({
    content: [{ type: 'text', text: 'The requested operation failed' }],
    structuredContent: { mustNotResolve: true },
    isError: true,
  });
  expect(failure.output).toEqual([
    { type: 'text', text: 'The requested operation failed' },
  ]);
  for (const suffix of ['protocol', 'malformed']) {
    const error = await invoke(tool(suffix)).then(
      () => undefined,
      (error: unknown) => error,
    );
    expect(error).toBeInstanceOf(Error);
  }
  // The agent reads the server's own reason, as in Pi.
  expect(
    String(await invoke(tool('protocol')).catch((error: unknown) => error)),
  ).toContain('private-provider-diagnostic');
});

test('colliding and long tool names stay distinct and call the original server tool', async () => {
  await connect();
  const names = registered.map((entry) => entry.name);
  expect(new Set(names).size).toBe(9);
  for (const name of names) {
    expect(name).toMatch(/^[A-Za-z0-9_]+$/);
    expect(name.length).toBeLessThanOrEqual(64);
  }
  const colliding = registered.filter((entry) =>
    entry.name.startsWith('mcp__fixture__a_b'),
  );
  expect(colliding.length).toBe(2);
  const called = await Promise.all(
    colliding.map(
      async (entry) =>
        (
          (await invoke(entry)).structuredOutput as {
            structuredContent: unknown;
          }
        ).structuredContent,
    ),
  );
  expect(called).toContainEqual({ name: 'a-b', value: '' });
  expect(called).toContainEqual({ name: 'a_b', value: '' });
  const long = registered.find((entry) =>
    entry.name.startsWith('mcp__fixture__long_'),
  )!;
  expect((await invoke(long)).structuredOutput).toEqual({
    content: [{ type: 'text', text: 'Readable tool result' }],
    structuredContent: { name: `long_${'tool_'.repeat(25)}`, value: '' },
  });
  await saveMcp('shared-name', stdioConfig);
  const collision = await saveMcp('shared_name', stdioConfig).then(
    () => undefined,
    (error: unknown) => error,
  );
  expect(collision).toBeInstanceOf(Error);
});

test('ambiguous server and tool separators never call another server tool', async () => {
  await saveMcp('a', {
    ...stdioConfig,
    env: { MCP_FIXTURE_NAMES: JSON.stringify(['b__c']) },
  });
  await saveMcp('a__b', {
    ...stdioConfig,
    env: { MCP_FIXTURE_NAMES: JSON.stringify(['c']) },
  });
  await enableMcp('a', true);
  await enableMcp('a__b', true);
  await prepareMcp(workspaceA);
  expect(registered.length).toBe(2);
  expect(new Set(registered.map((entry) => entry.name)).size).toBe(2);
  const results = await Promise.all(
    registered.map(
      async (entry) =>
        (
          (await invoke(entry)).structuredOutput as {
            structuredContent: unknown;
          }
        ).structuredContent,
    ),
  );
  expect(results).toContainEqual({ name: 'b__c', value: '' });
  expect(results).toContainEqual({ name: 'c', value: '' });
});

test('remembered tools cannot execute after disabling, changing, or removing their server', async () => {
  await connect();
  const remembered = tool('echo');
  expect(remembered.replay).toBe('unsafe');
  await enableMcp('fixture', false);
  expect(registered).toEqual([]);
  expect(listMcp().servers[0]?.status).toBe('Disabled');
  expect(
    await invoke(remembered).then(
      () => false,
      () => true,
    ),
  ).toBe(true);
  await enableMcp('fixture', true);
  await prepareMcp(workspaceA);
  expect((await invoke(tool('echo'))).isError).toBe(false);
  await saveMcp('fixture', {
    ...stdioConfig,
    env: { MCP_FIXTURE_LABEL: 'changed' },
  });
  expect(listMcp().servers[0]?.enabled).toBe(false);
  expect(
    await invoke(remembered).then(
      () => false,
      () => true,
    ),
  ).toBe(true);
  await removeMcp('fixture');
  expect(listMcp().servers).toEqual([]);
  expect(
    await invoke(remembered).then(
      () => false,
      () => true,
    ),
  ).toBe(true);
});

test('stdio uses each calling workspace and roots, while explicit cwd only changes the server cwd', async () => {
  await connect();
  const first = await workspace(workspaceA);
  const second = await workspace(workspaceB);
  expect(first.cwd).toBe(workspaceA);
  expect(second.cwd).toBe(workspaceB);
  expect(first.pid).not.toBe(second.pid);
  expect(first.roots).toEqual({
    roots: [{ uri: pathToFileURL(workspaceA).href, name: 'workspace' }],
  });
  expect(second.roots).toEqual({
    roots: [{ uri: pathToFileURL(workspaceB).href, name: 'workspace' }],
  });
  await saveMcp('fixture', { ...stdioConfig, cwd: explicitCwd });
  expect(alive(first.pid)).toBe(false);
  expect(alive(second.pid)).toBe(false);
  await enableMcp('fixture', true);
  await prepareMcp(workspaceA);
  const explicit = await workspace(workspaceB);
  expect(explicit.cwd).toBe(explicitCwd);
  expect(explicit.roots).toEqual({
    roots: [{ uri: pathToFileURL(workspaceB).href, name: 'workspace' }],
  });
  // A relative cwd is inside the calling workspace, as in Pi.
  await saveMcp('fixture', { ...stdioConfig, cwd: 'nested' });
  await enableMcp('fixture', true);
  await prepareMcp(workspaceB);
  expect((await workspace(workspaceB)).cwd).toBe(join(workspaceB, 'nested'));
});

test('environment variables fill in configured values and server instructions reach discovery', async () => {
  process.env.MCP_TEST_LABEL = 'from-environment';
  await connect('fixture', {
    ...stdioConfig,
    env: {
      MCP_FIXTURE_LABEL: '${MCP_TEST_LABEL}',
      MCP_FIXTURE_INSTRUCTIONS: 'Use echo for fixture checks',
    },
  });
  expect((await workspace()).label).toBe('from-environment');
  expect(
    mcpNamespaces.find((ns) => ns.name === 'mcp__fixture')?.instructions,
  ).toContain('Use echo for fixture checks');
  await saveMcp('missing', {
    ...stdioConfig,
    env: { X: '${MCP_TEST_MISSING}' },
  });
  await enableMcp('missing', true);
  await prepareMcp(workspaceA);
  expect(listMcp().servers.find((s) => s.name === 'missing')?.error).toContain(
    'MCP_TEST_MISSING',
  );
});

test('a call after the server died reconnects without waiting', async () => {
  await connect();
  const first = await workspace();
  process.kill(first.pid, 'SIGKILL');
  await Bun.sleep(100);
  const again = await workspace();
  expect(again.pid).not.toBe(first.pid);
});

test('reconnect and shutdown close real subprocesses and a changed configuration gets a new process', async () => {
  await connect();
  const first = await workspace();
  expect(first.label).toBe('first');
  await reconnectMcp('fixture');
  expect(alive(first.pid)).toBe(false);
  const second = await workspace();
  expect(second.pid).not.toBe(first.pid);
  await saveMcp('fixture', {
    ...stdioConfig,
    env: { MCP_FIXTURE_LABEL: 'replacement' },
  });
  expect(alive(second.pid)).toBe(false);
  await enableMcp('fixture', true);
  await prepareMcp(workspaceA);
  const third = await workspace();
  expect(third.label).toBe('replacement');
  await closeMcp();
  expect(alive(third.pid)).toBe(false);
});

test('HTTP tools receive the configured bearer header and close their remote session', async () => {
  const remote = httpFixture();
  try {
    await connect('httpfixture', {
      url: remote.url,
      headers: { Authorization: 'Bearer fixture-token' },
    });
    expect(
      (await invoke(tool('remote'), { message: 'over HTTP' })).structuredOutput,
    ).toEqual({
      content: [],
      structuredContent: { received: { message: 'over HTTP' } },
    });
    expect(listMcp().servers[0]?.config.headers).toEqual({
      Authorization: '<redacted>',
    });
    await closeMcp();
    expect(remote.deletes).toBe(1);
    expect(remote.headers.length).toBeGreaterThanOrEqual(4);
    expect(
      remote.headers.every((header) => header === 'Bearer fixture-token'),
    ).toBe(true);
  } finally {
    await remote.stop();
  }
});

test('Stop cancels a pending HTTP call before the server replies', async () => {
  const remote = httpFixture();
  try {
    await connect('cancellation', { url: remote.url });
    const controller = new AbortController();
    const pending = invoke(
      tool('remote'),
      { wait: true },
      workspaceA,
      withAbortSignal(controller.signal, BACKGROUND_CONTEXT),
    );
    const result = pending.then(
      () => undefined,
      (error: unknown) => error,
    );
    await remote.started;
    controller.abort();
    expect(String(await result)).toContain('MCP call cancelled');
  } finally {
    remote.release();
    await closeMcp();
    await remote.stop();
  }
});
