// An MCP server as a command. FIXTURE_CRASH ends it at once, and
// FIXTURE_SLOW_MS delays its first answer.
interface Message {
  id?: number;
  method: string;
  params?: { name?: string; arguments?: Record<string, unknown> };
}

if (process.env.FIXTURE_CRASH) {
  console.error('fixture broke with key private-stderr');
  process.exit(1);
}

let tools = ['echo', 'fail', 'grow', 'a-b', 'a_b'];

function answer({ method, params }: Message) {
  if (method === 'initialize')
    return {
      protocolVersion: '2025-11-25',
      serverInfo: { name: 'fixture', version: '1' },
      capabilities: { tools: { listChanged: true } },
      instructions: 'Use echo for fixture checks',
    };
  if (method === 'tools/list')
    return {
      tools: tools.map((name) => ({ name, inputSchema: { type: 'object' } })),
    };
  if (params?.name === 'grow') {
    tools = [...tools, 'grown'];
    send({ method: 'notifications/tools/list_changed' });
  }
  return {
    content: [{ type: 'text', text: `ran ${params?.name}` }],
    structuredContent: {
      ...params?.arguments,
      cwd: process.cwd(),
      pid: process.pid,
      label: process.env.FIXTURE_LABEL,
    },
    ...(params?.name === 'fail' && { isError: true }),
  };
}

function send(message: object) {
  console.log(JSON.stringify({ jsonrpc: '2.0', ...message }));
}

await Bun.sleep(Number(process.env.FIXTURE_SLOW_MS ?? 0));
for await (const line of console) {
  const message = JSON.parse(line) as Message;
  if (message.id !== undefined)
    send({ id: message.id, result: answer(message) });
}

export {};
