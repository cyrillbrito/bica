import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { connect, shows } from '../testing/bica';

async function launch(root: string, mode: string) {
  const child = Bun.spawn(
    [process.execPath, join(import.meta.dir, 'testing/replay.ts'), root, mode],
    {
      stdout: 'pipe',
      stderr: 'inherit',
    },
  );
  const reader = child.stdout.getReader();
  let output = '';
  while (!/port \d+/.test(output)) {
    const { value, done } = await reader.read();
    if (done) throw new Error(`Test Bica exited before listening: ${output}`);
    output += new TextDecoder().decode(value);
  }
  return { child, port: Number(output.match(/port (\d+)/)![1]) };
}

test('a crash after an MCP write starts does not repeat that write when code mode resumes', async () => {
  const root = await realpath(
    await mkdtemp(join(tmpdir(), 'bica-mcp-replay-')),
  );
  let writes = 0;
  const started = Promise.withResolvers<void>();
  const remote = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    async fetch(request) {
      if (request.method !== 'POST') return new Response(null, { status: 405 });
      const message = (await request.json()) as { id?: number; method: string };
      if (message.id === undefined) return new Response(null, { status: 202 });
      let result: unknown;
      if (message.method === 'initialize')
        result = {
          protocolVersion: '2025-11-25',
          serverInfo: { name: 'writes', version: '1' },
          capabilities: { tools: {} },
        };
      else if (message.method === 'tools/list')
        result = {
          tools: [{ name: 'write', inputSchema: { type: 'object' } }],
        };
      else if (message.method === 'tools/call') {
        writes++;
        started.resolve();
        if (writes > 1)
          return Response.json({
            jsonrpc: '2.0',
            id: message.id,
            result: { content: [] },
          });
        return new Promise<Response>(() => {});
      } else result = {};
      return Response.json({ jsonrpc: '2.0', id: message.id, result });
    },
  });
  const processes: Array<ReturnType<typeof Bun.spawn>> = [];
  try {
    const first = await launch(root, 'write');
    processes.push(first.child);
    const tab = await connect(first.port);
    const cwd = join(root, 'workspace');
    await mkdir(cwd);
    const projectId = await tab.request('project.add', { path: cwd });
    await tab.request('mcp.save', {
      name: 'writes',
      config: { url: `http://127.0.0.1:${remote.port}/mcp` },
    });
    await tab.request('mcp.enable', { name: 'writes', enabled: true });
    const { id } = await tab.request('session.create', {
      projectId,
      prompt: 'Make one write',
      requestId: crypto.randomUUID(),
    });
    await started.promise;
    expect(writes).toBe(1);
    first.child.kill('SIGKILL');
    await first.child.exited;
    tab.socket.close();
    const second = await launch(root, 'recover');
    processes.push(second.child);
    const resumed = await connect(second.port);
    await resumed
      .watch('conversation', { id })
      .until(
        (value) => shows(value, 'Recovered without repeating the write'),
        15000,
      );
    expect(writes).toBe(1);
    resumed.socket.close();
  } finally {
    for (const child of processes) {
      child.kill();
      await child.exited;
    }
    await remote.stop(true);
    await rm(root, { recursive: true, force: true });
  }
}, 20000);
