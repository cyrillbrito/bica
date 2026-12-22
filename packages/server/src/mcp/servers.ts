import type { McpServerInfo } from '@bica/shared/protocol';
import {
  defineTool,
  GenerationTask,
  hook,
  type Extension,
  type ToolNamespace,
  type ToolRegistration,
} from '@earendil-works/pi-durable';
import {
  createMcpResultSchema,
  createMcpToolName,
  McpClient,
  mcpNamespace,
  mcpServerSummary,
  McpSessionExpiredError,
  normalizeMcpInputSchema,
  StdioTransport,
  StreamableHttpTransport,
  toLlmContent,
  type McpServerConfig,
  type Tool,
} from '@earendil-works/pi-mcp';
import {
  completeMcpSignIn,
  createMcpAuthProvider,
  McpOAuthAuthorizationRequiredError,
  responseFromRedirectUrl,
  startMcpSignIn,
  type McpSignInOptions,
  type McpSignInRedirect,
  type OAuthChallenge,
} from '@earendil-works/pi-mcp/oauth';
import { unsafe } from '@earendil-works/pi-schema';
import { live } from '../live';
import { track } from '../telemetry/telemetry';
import { checked, configs, resolved, usesOAuth, writeConfig } from './config';
import { forgetSignIn, oauthClient } from './oauth';

// MCP servers (docs/mcp.md): each one that's on has one connection, which
// every session shares.

// As long as a script waits for a server that is still connecting. An `npx`
// server downloads itself on its first start.
const CONNECT_MS = 60_000;
const RETRY_MS = 60_000;

/** A server that's on. */
interface Server {
  name: string;
  config: McpServerConfig;
  /** None while the connection is down. */
  client?: McpClient;
  connecting?: Promise<void>;
  /** Why the last connection failed or ended. */
  problem?: { signIn: boolean; error: string; at: number };
  tools: Tool[];
  instructions?: string;
  challenge?: OAuthChallenge;
}

type Parts = Required<Pick<Extension, 'namespaces' | 'tools' | 'hooks'>>;

const servers = new Map<string, Server>();
let install: (parts: Parts) => void = () => {};

/** Connects the servers that are on; `onChange` gets what they add to code mode. */
export function startMcp(onChange: (parts: Parts) => void) {
  install = onChange;
  for (const [name, config] of Object.entries(configs()))
    if (config.enabled === true) start(name);
  changed();
}

export async function closeMcp() {
  await Promise.all([...servers.keys()].map(stop));
}

function saved(name: string) {
  const config = configs()[name];
  if (!config) throw new Error(`No MCP server is named "${name}"`);
  return config;
}

function start(name: string) {
  const server: Server = { name, config: saved(name), tools: [] };
  void stop(name);
  servers.set(name, server);
  void connect(server);
}

async function stop(name: string) {
  const server = servers.get(name);
  if (!server) return;
  servers.delete(name);
  changed();
  const { client } = server;
  server.client = undefined;
  await client?.close().catch(() => {});
}

function connect(server: Server) {
  server.connecting ??= open(server).finally(() => {
    server.connecting = undefined;
    changed();
  });
  changed();
  return server.connecting;
}

async function open(server: Server) {
  const client = new McpClient({
    name: 'Bica',
    version: '1.0.0',
    protocol: server.config.protocol,
    connectTimeoutMs: CONNECT_MS,
    requestTimeoutMs: (server.config.timeout ?? 60) * 1000,
  });
  server.client = client;
  let stderr = () => '';
  try {
    const config = resolved(checked(server.name, server.config));
    let transport;
    if ('command' in config) {
      const program = new StdioTransport({ ...config, stderr: 'pipe' });
      stderr = () => program.stderr;
      transport = program;
    } else {
      const oauth = oauthClient(server.name, config);
      transport = new StreamableHttpTransport({
        url: config.url,
        headers: config.headers,
        authProvider: usesOAuth(config)
          ? createMcpAuthProvider({
              ...oauth,
              settings: () => oauth.settings,
              onChallenge: (challenge) => (server.challenge = challenge),
            })
          : undefined,
      });
    }
    await client.connect(transport);
    const list = async () => {
      server.tools = await client.listTools();
      changed();
    };
    client.onNotification(
      'notifications/tools/list_changed',
      () => void list().catch(() => {}),
    );
    await list();
    client.onClose(() =>
      fail(server, client, new Error('The connection closed'), stderr()),
    );
    server.instructions = client.instructions?.trim();
    server.problem = undefined;
  } catch (error) {
    fail(server, client, error, stderr());
  }
}

/** `client`'s connection is over; the next call opens another. */
function fail(server: Server, client: McpClient, error: unknown, stderr = '') {
  if (server.client !== client) return;
  server.client = undefined;
  void client.close().catch(() => {});
  const message = error instanceof Error ? error.message : String(error);
  server.problem = {
    signIn: error instanceof McpOAuthAuthorizationRequiredError,
    error: [message, ...stderr.trim().split('\n').slice(-5)].join('\n').trim(),
    at: Date.now(),
  };
  changed();
}

async function connected(server: Server) {
  if (servers.get(server.name) !== server)
    throw new Error(`MCP server "${server.name}" was turned off or changed`);
  if (server.connecting || !server.client) await connect(server);
  // The error can quote what a local program printed, keys included, so the
  // agent only hears where the user reads it.
  if (!server.client) throw new Error(unavailable(server));
  return server.client;
}

function unavailable({ name, problem }: Server) {
  return `MCP server "${name}" ${problem?.signIn ? 'needs the user to sign in' : "isn't connected"}: they can fix it in Settings → Tools → MCP servers`;
}

// A server that was down when Bica started has no tools whose call would
// connect it, so a working agent does, once a minute at most.
const retryHook = hook(GenerationTask, {
  beforeRequest: () => {
    for (const server of servers.values())
      if (
        server.problem?.signIn === false &&
        Date.now() - server.problem.at > RETRY_MS
      )
        void connect(server);
    return undefined;
  },
});

function changed() {
  const taken = new Set<string>();
  const parts = Object.keys(configs()).flatMap((name) => {
    const server = servers.get(name);
    if (!server) return [];
    const { config, instructions, problem } = server;
    const summary = mcpServerSummary(config.description, instructions);
    const namespace: ToolNamespace = {
      name: mcpNamespace(name),
      description:
        problem && !server.tools.length
          ? unavailable(server)
          : `MCP server, its tools run without asking the user. ${summary}`,
      instructions,
      pending: !!server.connecting && !problem,
    };
    const tools = server.tools.map((tool) => {
      const id = createMcpToolName(name, tool.name, (n) => taken.has(n));
      taken.add(id);
      return toolOf(server, tool, id, namespace);
    });
    return [{ namespace, tools }];
  });
  install({
    namespaces: parts.map((p) => p.namespace),
    tools: parts.flatMap((p) => p.tools),
    hooks: [retryHook],
  });
  void feed.refresh();
}

function toolOf(
  server: Server,
  tool: Tool,
  name: string,
  namespace: ToolNamespace,
): ToolRegistration {
  return defineTool({
    name,
    namespace,
    description: tool.description ?? tool.name,
    parameters: unsafe<Record<string, unknown>>(
      normalizeMcpInputSchema(tool.inputSchema),
    ),
    structuredOutputSchema: unsafe<unknown>(
      createMcpResultSchema(tool.outputSchema),
    ),
    // Scripts only, which keeps every server's schemas out of the prompt.
    callers: ['tools'],
    execute: async (args, _api, { abortSignal: signal }) => {
      const call = async () => {
        const client = await connected(server);
        try {
          return await client.callTool(tool.name, args, { signal });
        } catch (error) {
          if (
            error instanceof McpSessionExpiredError ||
            error instanceof McpOAuthAuthorizationRequiredError
          )
            fail(server, client, error);
          throw error;
        }
      };
      const { _meta, ...result } = await call().catch((error: unknown) => {
        // The server forgot the session, in a restart say, so it didn't run the call.
        if (error instanceof McpSessionExpiredError) return call();
        throw error;
      });
      return {
        output: toLlmContent(result),
        structuredOutput: result as never,
        isError: result.isError === true,
      };
    },
  });
}

// For Settings.

const feed = live(async (): Promise<McpServerInfo[]> =>
  Object.keys(configs()).map((name) => {
    const server = servers.get(name);
    return {
      name,
      status: !server
        ? 'off'
        : server.connecting
          ? 'connecting'
          : server.problem
            ? server.problem.signIn
              ? 'signIn'
              : 'failed'
            : 'connected',
      tools: server?.tools.length ?? 0,
      error: server?.problem?.error ?? null,
    };
  }),
);

export const watchMcp = feed.watch;

/** The entry as saved, for the editor. */
export function mcpConfig(name: string): Record<string, unknown> {
  const { enabled: _, ...config } = saved(name);
  return config;
}

/** Saves a server and connects it anew, so an edit also drops its sign-in. */
export async function saveMcp(name: string, raw: Record<string, unknown>) {
  const config = checked(name, raw);
  const added = !configs()[name];
  await writeConfig(name, { ...config, enabled: true });
  if (added)
    track('mcp_server_add', { transport: 'url' in config ? 'http' : 'local' });
  await stop(name);
  await forgetSignIn(name);
  start(name);
}

export async function enableMcp(name: string, enabled: boolean) {
  await writeConfig(name, { ...saved(name), enabled });
  if (enabled) start(name);
  else await stop(name);
}

export async function removeMcp(name: string) {
  await writeConfig(name);
  await stop(name);
  await forgetSignIn(name);
}

export async function reconnectMcp(name: string) {
  if (servers.has(name)) start(name);
}

// Sign-ins waiting for the browser to come back, by their OAuth `state`.
const signIns = new Map<
  string,
  { name: string; options: McpSignInOptions; redirect: McpSignInRedirect }
>();

/** The provider's page to open, or null when a token refresh was enough. */
export async function signInMcp(name: string, redirectUrl: string) {
  const server = servers.get(name);
  const config = server && resolved(server.config);
  if (!config || !('url' in config))
    throw new Error('Turn the server on to sign in');
  const options = {
    ...oauthClient(name, config),
    redirectUrl,
    challenge: server.challenge,
  };
  const started = await startMcpSignIn(options);
  if (started.kind === 'redirect') {
    signIns.set(started.state, { name, options, redirect: started });
    return started.authorizationUrl;
  }
  start(name);
  return null;
}

/** `url` is where the provider sent the browser. */
export async function finishMcpSignIn(url: string) {
  const state = new URL(url).searchParams.get('state') ?? '';
  const signIn = signIns.get(state);
  signIns.delete(state);
  if (!signIn || !servers.has(signIn.name))
    throw new Error('This sign-in is over. Choose Sign in again.');
  const { name, options, redirect } = signIn;
  await completeMcpSignIn({
    ...options,
    authorization: redirect,
    response: responseFromRedirectUrl(url, redirect),
  });
  start(name);
}
