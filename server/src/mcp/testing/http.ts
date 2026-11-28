import type { Tool } from '@earendil-works/pi-mcp';

export function httpFixture(
  options: {
    hold?: 'initialize' | 'tools/list';
    tools?: Tool[];
    notifications?: boolean;
  } = {},
) {
  const started = Promise.withResolvers<void>();
  const released = Promise.withResolvers<void>();
  const blocked = Promise.withResolvers<void>();
  const resumed = Promise.withResolvers<void>();
  const subscribed = Promise.withResolvers<void>();
  const streams = new Set<ReadableStreamDefaultController<Uint8Array>>();
  let tools = options.tools ?? [
    { name: 'remote', inputSchema: { type: 'object' } },
  ];
  let deletes = 0;
  const headers: string[] = [];
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    async fetch(request) {
      headers.push(request.headers.get('authorization') ?? '');
      if (request.method === 'DELETE') {
        deletes++;
        return new Response(null, { status: 204 });
      }
      if (request.method === 'GET' && options.notifications) {
        let own: ReadableStreamDefaultController<Uint8Array>;
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            own = controller;
            streams.add(controller);
            controller.enqueue(new TextEncoder().encode(': connected\n\n'));
            subscribed.resolve();
          },
          cancel() {
            streams.delete(own);
          },
        });
        return new Response(body, {
          headers: { 'Content-Type': 'text/event-stream' },
        });
      }
      if (request.method !== 'POST') return new Response(null, { status: 405 });
      const message = (await request.json()) as {
        id?: number;
        method: string;
        params?: { arguments?: Record<string, unknown> };
      };
      if (message.id === undefined) return new Response(null, { status: 202 });
      if (message.method === options.hold) {
        blocked.resolve();
        await resumed.promise;
      }
      let result: unknown;
      if (message.method === 'initialize')
        result = {
          protocolVersion: '2025-11-25',
          serverInfo: { name: 'remote-fixture', version: '1' },
          capabilities: { tools: { listChanged: true } },
        };
      else if (message.method === 'tools/list') result = { tools };
      else {
        if (message.params?.arguments?.wait) {
          started.resolve();
          await released.promise;
        }
        result = {
          content: [],
          structuredContent: { received: message.params?.arguments },
        };
      }
      return Response.json(
        { jsonrpc: '2.0', id: message.id, result },
        {
          headers: { 'Mcp-Session-Id': 'fixture-session' },
        },
      );
    },
  });
  return {
    url: `${server.url.origin}/mcp`,
    headers,
    get deletes() {
      return deletes;
    },
    started: started.promise,
    blocked: blocked.promise,
    subscribed: subscribed.promise,
    resume: () => resumed.resolve(),
    release: () => released.resolve(),
    changeTools(next: Tool[]) {
      tools = next;
      const event = new TextEncoder().encode(
        `event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/tools/list_changed' })}\n\n`,
      );
      for (const stream of streams) stream.enqueue(event);
    },
    async stop() {
      released.resolve();
      resumed.resolve();
      for (const stream of streams) {
        try {
          stream.close();
        } catch {}
      }
      streams.clear();
      await server.stop(true);
    },
  };
}
