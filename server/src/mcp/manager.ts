import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  createMcpToolName,
  limitMcpContent,
  McpClient,
  McpSessionExpiredError,
  mcpNamespace,
  normalizeMcpInputSchema,
  StdioTransport,
  StreamableHttpTransport,
  toLlmContent,
  type McpHttpServerConfig,
  type McpServerConfig,
  type Tool,
} from '@earendil-works/pi-mcp';
import { McpOAuthAuthorizationRequiredError } from '@earendil-works/pi-mcp/oauth';
import { defineTool, type ToolRegistration } from '@earendil-works/pi-durable';
import { unsafe } from '@earendil-works/pi-schema';
import { jsonFile } from '../storage';
import {
  configurations,
  publicConfig,
  removeConfig,
  resolved,
  saveConfig,
  setEnabled,
  usesOAuth,
} from './config';
import { authProvider, clearAuth, completeSignIn, startSignIn } from './oauth';

const CONNECT_MS = 10000;
function connectTimeout(config: McpServerConfig) {
  return Math.min((config.timeout ?? CONNECT_MS / 1000) * 1000, 120000);
}
const catalogs = jsonFile<Record<string, Tool[]>>('mcp-catalog.json', {
  initial: () => ({}),
  secret: true,
});
const schemas = new Map<string, Tool[]>();
const slots = new Map<string, Connection>();
let publish: (tools: ToolRegistration[]) => void = () => {};
let stopping = false;

interface Connection {
  name: string;
  workspace: string;
  config: McpServerConfig;
  client: McpClient;
  ready: Promise<void>;
  tools: Tool[];
  connected?: boolean;
  error?: string;
  /** What the server says about its tools as a group, from `initialize`. */
  instructions?: string;
  stderr?: () => string;
}

export const mcpNamespaces: Array<{
  name: string;
  prefix: string;
  description?: string;
  instructions?: string;
}> = [];

function enabled(name: string) {
  return configurations()[name]?.enabled === true;
}

function current(slot: Connection) {
  return (
    !stopping &&
    enabled(slot.name) &&
    JSON.stringify(configurations()[slot.name]) ===
      JSON.stringify(slot.config) &&
    slots.get(key(slot.name, slot.workspace)) === slot
  );
}

function key(name: string, workspace: string) {
  return `${name}\0${workspace}`;
}

/** As Pi reports it: the error, and the end of what a local server printed to stderr. */
function failure(error: unknown, slot?: Connection) {
  if (error instanceof McpOAuthAuthorizationRequiredError)
    return `MCP server "${slot?.name}" requires sign-in. Sign in under Settings → MCP servers.`;
  const message = error instanceof Error ? error.message : String(error);
  const stderr = slot?.stderr?.().trim().split('\n').slice(-5).join('\n');
  return stderr ? `${message}\n${stderr}` : message;
}

function toolSignature(tool: Tool) {
  return JSON.stringify(normalizeMcpInputSchema(tool.inputSchema));
}

function toolName(server: string, tool: string) {
  return createMcpToolName(server, tool, (candidate) =>
    [...schemas].some(
      ([other, peers]) =>
        enabled(other) &&
        peers.some(
          (p) =>
            (other !== server || p.name !== tool) &&
            createMcpToolName(other, p.name) === candidate,
        ),
    ),
  );
}

function registrations(): ToolRegistration[] {
  return [...schemas].flatMap(([server, tools]) => {
    if (!enabled(server)) return [];
    return tools.map((tool) =>
      defineTool({
        name: toolName(server, tool.name),
        description: tool.description ?? tool.name,
        parameters: unsafe<Record<string, unknown>>(
          normalizeMcpInputSchema(tool.inputSchema),
        ),
        callers: ['tools'],
        deferred: true,
        replay: 'unsafe',
        structuredOutputSchema: unsafe<unknown>({
          type: 'object',
          properties: {
            content: {
              type: 'array',
              items: { type: 'object', additionalProperties: true },
            },
            structuredContent: {},
            isError: { type: 'boolean' },
          },
          required: ['content'],
          additionalProperties: true,
        }),
        execute: async (args, api, context) => {
          if (!enabled(server))
            throw new Error('MCP server is disabled or removed');
          const workspace = (await api.agent(context)).cwd;
          if (!workspace) throw new Error('MCP tools need a session workspace');
          let slot = await connection(server, workspace);
          if (!current(slot))
            throw new Error(
              'MCP configuration changed; discover the tool again',
            );
          const local = slot.tools.find((t) => t.name === tool.name);
          if (!local)
            throw new Error(
              'This MCP tool is not available in the calling workspace; reconnect and discover tools again',
            );
          if (toolSignature(local) !== toolSignature(tool))
            throw new Error(
              'MCP tool schemas differ across workspaces; set an explicit cwd for this server and reconnect',
            );
          const call = (target: Connection) =>
            target.client.callTool(tool.name, args, {
              signal: context.abortSignal,
              timeoutMs: (target.config.timeout ?? 60) * 1000,
            });
          let result;
          try {
            try {
              result = await call(slot);
            } catch (error) {
              // The server forgot the HTTP session (a restart or deploy), so it didn't run the call.
              if (!(error instanceof McpSessionExpiredError)) throw error;
              await drop(slot);
              slot = await connection(server, workspace);
              result = await call(slot);
            }
          } catch (error) {
            if (context.abortSignal?.aborted)
              throw new Error('MCP call cancelled');
            throw new Error(failure(error, slot));
          }
          if (!current(slot))
            throw new Error(
              'MCP server was disabled or changed during the call; its side effects may already have happened',
            );
          const converted = toLlmContent(result);
          if (
            result.isError &&
            !converted.some((block) => block.type === 'text' && block.text)
          )
            converted.push({
              type: 'text',
              text: 'MCP server reported a tool error',
            });
          const limited = await limitMcpContent(
            converted,
            async (data, extension) => {
              const folder = await mkdtemp(join(tmpdir(), 'bica-mcp-'));
              const path = join(folder, `output${extension}`);
              await Bun.write(path, data);
              return path;
            },
          );
          const { _meta: _ignored, ...value } = result;
          return {
            output: limited.content,
            structuredOutput: value as never,
            ...(limited.fullOutputPath
              ? { details: { fullOutputPath: limited.fullOutputPath } }
              : {}),
            isError: result.isError === true,
            ...(result.isError
              ? {
                  diagnostics: [
                    {
                      code: 'mcp_tool_error',
                      severity: 'error' as const,
                      message: 'MCP server reported a tool error',
                    },
                  ],
                }
              : {}),
          };
        },
      }),
    );
  });
}

function refreshRegistry() {
  const namespaces = Object.entries(configurations())
    .filter(([name]) => enabled(name))
    .map(([name, config]) => {
      const own = [...slots.values()].find(
        (slot) => slot.name === name && slot.instructions,
      );
      return {
        name: mcpNamespace(name),
        prefix: `${mcpNamespace(name)}__`,
        description: config.description ?? `Tools from the ${name} MCP server`,
        instructions: [
          own?.instructions,
          'Scripts receive {content, structuredContent?, isError?}; check isError before treating a result as successful.',
        ]
          .filter(Boolean)
          .join('\n\n'),
      };
    });
  // Exact prefixes keep a server named a__b distinct from a tool b__c on server a.
  mcpNamespaces.splice(
    0,
    mcpNamespaces.length,
    ...namespaces,
    ...[...schemas].flatMap(([server, tools]) => {
      const namespace = namespaces.find(
        (ns) => ns.name === mcpNamespace(server),
      );
      return namespace
        ? tools.map((tool) => ({
            ...namespace,
            prefix: toolName(server, tool.name),
          }))
        : [];
    }),
  );
  publish(registrations());
}

export function installMcp(onTools: (tools: ToolRegistration[]) => void) {
  stopping = false;
  publish = onTools;
  for (const [name, tools] of Object.entries(catalogs.read())) {
    if (enabled(name)) schemas.set(name, tools);
  }
  refreshRegistry();
}

async function updateCatalog(slot: Connection) {
  const tools = await slot.client.listTools({
    timeoutMs: connectTimeout(slot.config),
    signal: AbortSignal.timeout(connectTimeout(slot.config)),
  });
  if (!current(slot)) return;
  slot.tools = tools;
  schemas.set(slot.name, tools);
  refreshRegistry();
  await catalogs.update((draft) => {
    if (current(slot)) draft[slot.name] = tools;
  });
}

async function connect(slot: Connection) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const config = resolved(slot.name, slot.config, slot.workspace);
    let transport;
    if ('command' in config) {
      const stdio = new StdioTransport({
        command: config.command,
        args: config.args,
        env: config.env,
        cwd: config.cwd,
        stderr: 'pipe',
      });
      slot.stderr = () => stdio.stderr;
      transport = stdio;
    } else
      transport = new StreamableHttpTransport({
        url: config.url,
        headers: config.headers,
        ...(usesOAuth(config) && {
          authProvider: authProvider(slot.name, config),
        }),
      });
    await Promise.race([
      slot.client.connect(transport),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new DOMException('Timed out', 'TimeoutError')),
          connectTimeout(config),
        );
      }),
    ]);
    if (!current(slot)) {
      await slot.client.close();
      return;
    }
    slot.instructions = slot.client.instructions?.trim() || undefined;
    slot.client.onNotification('notifications/tools/list_changed', () => {
      void updateCatalog(slot).catch(() => {
        slot.error = 'Could not refresh MCP tools; reconnect this server';
      });
    });
    // The next call reconnects; until then the status says why.
    slot.client.onClose(() => {
      if (current(slot)) {
        slot.connected = false;
        slot.error ??= failure(new Error('Connection closed'), slot);
      }
    });
    await updateCatalog(slot);
    if (current(slot)) slot.connected = true;
  } catch (error) {
    slot.error = failure(error, slot);
    await slot.client.close().catch(() => {});
    throw new Error(slot.error);
  } finally {
    clearTimeout(timer);
  }
}

async function drop(slot: Connection) {
  if (slots.get(key(slot.name, slot.workspace)) === slot)
    slots.delete(key(slot.name, slot.workspace));
  await slot.client.close().catch(() => {});
}

/** `retry`: a failed or dropped connection is opened again, as Pi does on the next call. */
async function connection(
  name: string,
  workspace: string,
  retry = true,
): Promise<Connection> {
  const config = configurations()[name];
  if (stopping) throw new Error('MCP is shutting down');
  if (!config || !enabled(name))
    throw new Error('MCP server is disabled or removed');
  const id = key(name, workspace);
  let slot = slots.get(id);
  if (slot?.error && retry) {
    await drop(slot);
    slot = undefined;
  }
  if (!slot) {
    slot = {
      name,
      workspace,
      config,
      tools: [],
      ready: Promise.resolve(),
      client: new McpClient({
        name: 'Bica',
        version: '1.0.0',
        requestTimeoutMs: connectTimeout(config),
        roots: [{ uri: pathToFileURL(workspace).href, name: 'workspace' }],
      }),
    };
    slots.set(id, slot);
    slot.ready = connect(slot);
  }
  await slot.ready;
  if (slot.error) throw new Error(slot.error);
  return slot;
}

export async function prepareMcp(workspace: string) {
  await Promise.allSettled(
    Object.keys(configurations())
      .filter(enabled)
      // A broken server waits for a tool call or Reconnect, not every prompt.
      .map((name) => connection(name, workspace, false)),
  );
}

export function listMcp() {
  return {
    servers: Object.entries(configurations()).map(([name, config]) => {
      const own = [...slots.values()].filter((slot) => slot.name === name);
      return {
        name,
        enabled: enabled(name),
        config: publicConfig(config),
        status: !enabled(name)
          ? 'Disabled'
          : own.some((s) => s.connected && !s.error)
            ? 'Connected'
            : own.some((s) => s.error)
              ? 'Failed'
              : own.length
                ? 'Connecting'
                : 'Connects when a session runs',
        toolCount: enabled(name) ? (schemas.get(name)?.length ?? 0) : 0,
        error: own.find((s) => s.error)?.error,
      };
    }),
  };
}

async function closeServer(name: string) {
  const own = [...slots.entries()].filter(([, slot]) => slot.name === name);
  for (const [id] of own) slots.delete(id);
  await Promise.allSettled(own.map(([, slot]) => slot.client.close()));
}

export async function saveMcp(name: string, config: Record<string, unknown>) {
  await saveConfig(name, config);
  await closeServer(name);
  schemas.delete(name);
  await catalogs.update((draft) => {
    delete draft[name];
  });
  await clearAuth(name);
  refreshRegistry();
}

export async function enableMcp(name: string, enabled: boolean) {
  await setEnabled(name, enabled);
  await closeServer(name);
  refreshRegistry();
}

export async function removeMcp(name: string) {
  await removeConfig(name);
  await closeServer(name);
  schemas.delete(name);
  await catalogs.update((draft) => {
    delete draft[name];
  });
  await clearAuth(name);
  refreshRegistry();
}

export async function reconnectMcp(name: string) {
  const workspaces = [...slots.values()]
    .filter((slot) => slot.name === name)
    .map((slot) => slot.workspace);
  await closeServer(name);
  if (enabled(name))
    await Promise.allSettled(
      workspaces.map((workspace) => connection(name, workspace)),
    );
}

function oauthServer(name: string) {
  const config = configurations()[name];
  if (!config?.enabled || !usesOAuth(config))
    throw new Error(
      'Sign-in is for enabled HTTP servers without an Authorization header',
    );
  return resolved(name, config, '/') as McpHttpServerConfig;
}

// Provider error text can carry anything, so the browser gets a fixed message.
export async function signInMcp(name: string, redirectUrl: string) {
  const config = oauthServer(name);
  try {
    const result = await startSignIn(name, config, redirectUrl);
    return result.kind === 'redirect'
      ? { kind: 'redirect' as const, authorizationUrl: result.authorizationUrl }
      : { kind: 'authorized' as const };
  } catch {
    throw new Error(
      'MCP sign-in failed; check the server URL and its OAuth settings, and open Bica over HTTPS or localhost',
    );
  }
}

export async function completeMcpSignIn(name: string, url: string) {
  const config = oauthServer(name);
  try {
    await completeSignIn(name, config, url);
  } catch {
    throw new Error(
      'MCP sign-in failed; paste the whole URL from the latest sign-in, or sign in again',
    );
  }
  await reconnectMcp(name);
}

export async function closeMcp() {
  stopping = true;
  const own = [...slots.values()];
  slots.clear();
  await Promise.allSettled(own.map((slot) => slot.client.close()));
}
