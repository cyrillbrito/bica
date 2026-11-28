import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  mcpNamespace,
  validateMcpServerConfig,
  type McpHttpServerConfig,
  type McpServerConfig,
} from '@earendil-works/pi-mcp';
import { jsonFile } from '../storage';

const file = jsonFile<{ mcpServers: Record<string, McpServerConfig> }>(
  'mcp.json',
  { initial: () => ({ mcpServers: {} }), secret: true },
);
const REDACTED = '<redacted>';

export function configurations() {
  return file.read().mcpServers;
}

export function checkedConfig(name: string, raw: unknown) {
  // Stored as an object key, so `__proto__` and friends would change the object instead of adding to it.
  if (name in Object.prototype) throw new Error(`"${name}" is a reserved name`);
  const result = validateMcpServerConfig(name, raw);
  if (result.kind === 'invalid') throw new Error(result.error);
  for (const other of Object.keys(configurations())) {
    if (other !== name && mcpNamespace(other) === mcpNamespace(name))
      throw new Error(
        `"${name}" and "${other}" share a tool namespace; rename one`,
      );
  }
  return result.config as McpServerConfig;
}

/** `$VAR` and `${VAR}` from Bica's environment, as Pi resolves them; `$$` is a literal `$`. */
function expand(value: string, where: string) {
  return value.replace(
    /\$(\$|\{([A-Za-z_]\w*)\}|([A-Za-z_]\w*))/g,
    (match, escaped: string, braced?: string, bare?: string) => {
      if (escaped === '$') return '$';
      const name = braced ?? bare!;
      const found = process.env[name];
      if (!found)
        throw new Error(`${where} needs the environment variable ${name}`);
      return found;
    },
  );
}

function expandHome(value: string) {
  return value === '~' || value.startsWith('~/')
    ? join(homedir(), value.slice(1))
    : value;
}

function expandAll(values: Record<string, string> | undefined, where: string) {
  return (
    values &&
    Object.fromEntries(
      Object.entries(values).map(([k, v]) => [k, expand(v, `${where} "${k}"`)]),
    )
  );
}

/** The configuration a connection uses: variables filled in, paths resolved against the workspace. */
export function resolved(
  name: string,
  config: McpServerConfig,
  workspace: string,
) {
  const where = `MCP server "${name}"`;
  if ('command' in config)
    return {
      ...config,
      command: expandHome(config.command),
      args: config.args?.map(expandHome),
      env: expandAll(config.env, `${where} env`),
      cwd: resolve(workspace, expandHome(config.cwd ?? '.')),
    };
  const http: McpHttpServerConfig = {
    ...config,
    headers: expandAll(config.headers, `${where} header`),
  };
  if (config.oauth) {
    // Bica picks the callback from the browser's page, so loopback callback settings don't apply.
    const { callbackUrl: _url, callbackPort: _port, ...oauth } = config.oauth;
    http.oauth = oauth.clientSecret
      ? {
          ...oauth,
          clientSecret: expand(
            oauth.clientSecret,
            `${where} oauth.clientSecret`,
          ),
        }
      : oauth;
  }
  return http;
}

/** HTTP servers sign in with OAuth unless they send their own `Authorization` header, as in Pi. */
export function usesOAuth(
  config: McpServerConfig,
): config is McpHttpServerConfig {
  return (
    'url' in config &&
    !Object.keys(config.headers ?? {}).some(
      (header) => header.toLowerCase() === 'authorization',
    )
  );
}

function restore(value: unknown, old: unknown): unknown {
  if (value === REDACTED) {
    if (old === undefined)
      throw new Error('Replace <redacted> with a value or a ${VARIABLE}');
    return old;
  }
  if (Array.isArray(value))
    return value.map((v, i) =>
      restore(v, Array.isArray(old) ? old[i] : undefined),
    );
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        k,
        restore(
          v,
          old && typeof old === 'object' && Object.hasOwn(old, k)
            ? (old as Record<string, unknown>)[k]
            : undefined,
        ),
      ]),
    );
  return value;
}

export async function saveConfig(name: string, raw: Record<string, unknown>) {
  const config = checkedConfig(name, restore(raw, configurations()[name]));
  // A pasted or edited server waits for Enable and its trust warning.
  await file.update(({ mcpServers }) => {
    mcpServers[name] = { ...config, enabled: false };
  });
}

export async function setEnabled(name: string, enabled: boolean) {
  await file.update(({ mcpServers }) => {
    const config = mcpServers[name];
    if (!config || !Object.hasOwn(mcpServers, name))
      throw new Error('MCP server not found');
    mcpServers[name] = { ...config, enabled };
  });
}

export async function removeConfig(name: string) {
  await file.update(({ mcpServers }) => {
    delete mcpServers[name];
  });
}

/** Only `${VAR}` references show: a literal value may be a secret, and the browser needn't see it. */
function hide(value: string) {
  return value.replace(/\$\$|\$\{[A-Za-z_]\w*\}|\$[A-Za-z_]\w*/g, '').trim()
    ? REDACTED
    : value;
}

function hideAll(values: Record<string, string> | undefined) {
  return (
    values &&
    Object.fromEntries(Object.entries(values).map(([k, v]) => [k, hide(v)]))
  );
}

export function publicConfig(config: McpServerConfig): Record<string, unknown> {
  if ('command' in config) return { ...config, env: hideAll(config.env) };
  const url = new URL(config.url);
  return {
    ...config,
    url: url.search || url.username || url.password ? REDACTED : config.url,
    headers: hideAll(config.headers),
    ...(config.oauth?.clientSecret && {
      oauth: { ...config.oauth, clientSecret: hide(config.oauth.clientSecret) },
    }),
  };
}
