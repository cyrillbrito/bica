interface Message {
  jsonrpc: '2.0';
  id?: string | number;
  method?: string;
  params?: { name?: string; arguments?: Record<string, unknown> };
  result?: unknown;
}

const names: string[] = process.env.MCP_FIXTURE_NAMES
  ? JSON.parse(process.env.MCP_FIXTURE_NAMES)
  : [
      'echo',
      'image',
      'fail',
      'protocol',
      'malformed',
      'workspace',
      'a-b',
      'a_b',
      `long_${'tool_'.repeat(25)}`,
    ];
const waiting = new Map<string, (value: unknown) => void>();
let rootRequest = 0;

function send(value: object) {
  console.log(JSON.stringify({ jsonrpc: '2.0', ...value }));
}

async function respond(message: Message) {
  const id = message.id;
  if (!message.method) {
    const finish = waiting.get(String(id));
    waiting.delete(String(id));
    finish?.(message.result);
    return;
  }
  if (id === undefined) return;
  if (message.method === 'initialize') {
    send({
      id,
      result: {
        protocolVersion: '2025-11-25',
        serverInfo: { name: 'test-fixture', version: '1' },
        capabilities: { tools: {} },
        ...(process.env.MCP_FIXTURE_INSTRUCTIONS && {
          instructions: process.env.MCP_FIXTURE_INSTRUCTIONS,
        }),
      },
    });
    return;
  }
  if (message.method === 'tools/list') {
    send({
      id,
      result: {
        tools: names.map((name) => ({
          name,
          description: `Fixture ${name}`,
          inputSchema: {
            type: 'object',
            properties: { value: { type: 'string' } },
          },
        })),
      },
    });
    return;
  }
  if (message.method !== 'tools/call') {
    send({ id, result: {} });
    return;
  }
  const name = message.params?.name;
  if (name === 'protocol') {
    send({
      id,
      error: { code: -32603, message: 'private-provider-diagnostic' },
    });
    return;
  }
  if (name === 'malformed') {
    send({ id, result: { content: 'not an array' } });
    return;
  }
  if (name === 'fail') {
    send({
      id,
      result: {
        content: [{ type: 'text', text: 'The requested operation failed' }],
        structuredContent: { mustNotResolve: true },
        isError: true,
      },
    });
    return;
  }
  if (name === 'image') {
    send({
      id,
      result: {
        content: [{ type: 'image', data: 'aW1hZ2U=', mimeType: 'image/png' }],
      },
    });
    return;
  }
  if (name === 'workspace') {
    const requestId = `roots-${++rootRequest}`;
    const roots = new Promise((resolve) => waiting.set(requestId, resolve));
    send({ id: requestId, method: 'roots/list' });
    send({
      id,
      result: {
        content: [],
        structuredContent: {
          cwd: process.cwd(),
          pid: process.pid,
          label: process.env.MCP_FIXTURE_LABEL ?? '',
          roots: await roots,
        },
      },
    });
    return;
  }
  send({
    id,
    result: {
      content: [{ type: 'text', text: 'Readable tool result' }],
      structuredContent: {
        name,
        value: message.params?.arguments?.value ?? '',
      },
      _meta: { private: 'not model-visible' },
    },
  });
}

export {};

let buffer = '';
for await (const chunk of Bun.stdin.stream()) {
  buffer += new TextDecoder().decode(chunk);
  let end: number;
  while ((end = buffer.indexOf('\n')) !== -1) {
    const line = buffer.slice(0, end);
    buffer = buffer.slice(end + 1);
    if (line.trim()) void respond(JSON.parse(line));
  }
}
