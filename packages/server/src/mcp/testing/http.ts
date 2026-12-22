/**
 * An MCP server over HTTP with one tool, `whoami`, which answers with the
 * `Authorization` header it got. With `oauth` it is its own OAuth provider
 * too, and takes only the token it gave last.
 */
export function httpFixture({ oauth = false } = {}) {
  let session = 1;
  let token = 0;
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    async fetch(request) {
      const { pathname, origin } = new URL(request.url);
      if (oauth && pathname.startsWith('/.well-known/oauth-protected-resource'))
        return Response.json({
          resource: `${origin}/mcp`,
          authorization_servers: [origin],
        });
      if (oauth && pathname.startsWith('/.well-known/'))
        return Response.json({
          issuer: origin,
          authorization_endpoint: `${origin}/authorize`,
          token_endpoint: `${origin}/token`,
          registration_endpoint: `${origin}/register`,
          response_types_supported: ['code'],
          code_challenge_methods_supported: ['S256'],
          token_endpoint_auth_methods_supported: ['none'],
        });
      if (pathname === '/register')
        return Response.json(
          { ...((await request.json()) as object), client_id: 'fixture' },
          { status: 201 },
        );
      if (pathname === '/token')
        return Response.json({
          access_token: `private-access-${++token}`,
          refresh_token: `private-refresh-${token}`,
          token_type: 'Bearer',
          expires_in: 3600,
        });
      const auth = request.headers.get('authorization');
      if (pathname !== '/mcp' || request.method !== 'POST')
        return new Response(null, { status: 405 });
      if (oauth && (!token || auth !== `Bearer private-access-${token}`))
        return new Response(null, {
          status: 401,
          headers: { 'WWW-Authenticate': 'Bearer' },
        });
      const { id, method } = (await request.json()) as {
        id?: number;
        method: string;
      };
      if (id === undefined) return new Response(null, { status: 202 });
      const held = request.headers.get('mcp-session-id');
      if (held && held !== String(session))
        return new Response(null, { status: 404 });
      const result =
        method === 'initialize'
          ? {
              protocolVersion: '2025-11-25',
              serverInfo: { name: 'http', version: '1' },
              capabilities: { tools: {} },
            }
          : method === 'tools/list'
            ? {
                tools: [{ name: 'whoami', inputSchema: { type: 'object' } }],
              }
            : { content: [{ type: 'text', text: `called with ${auth}` }] };
      return Response.json(
        { jsonrpc: '2.0', id, result },
        { headers: { 'Mcp-Session-Id': String(session) } },
      );
    },
  });
  return {
    url: `${server.url.origin}/mcp`,
    /** Forgets its sessions, as a restart does. */
    restart() {
      session++;
    },
    /** Takes no token given so far, but still refreshes. */
    expire() {
      token++;
    },
    stop: () => server.stop(true),
  };
}
