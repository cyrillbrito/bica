import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  validateMcpServerConfig,
  type McpHttpServerConfig,
  type McpServerConfig,
} from '@earendil-works/pi-mcp';
import { jsonFile } from '../storage';

const file = jsonFile<{ mcpServers: Record<string, McpServerConfig> }>(
  'mcp.json',
  { initial: () => ({ mcpServers: {} }), secret: true },
);

export function configs() {
  return file.read().mcpServers;
}

export function checked(name: string, raw: unknown): McpServerConfig {
  // Stored as an object key, which `__proto__` and friends would break.
  if (name in Object.prototype) throw new Error(`"${name}" is a reserved name`);
  const result = validateMcpServerConfig(name, raw);
  if (result.kind === 'invalid') throw new Error(result.error);
  return result.config;
}

/** Saves a server's entry; none removes it. */
export async function writeConfig(name: string, config?: McpServerConfig) {
  await file.update(({ mcpServers }) => {
    if (config) mcpServers[name] = config;
    else delete mcpServers[name];
  });
}

/** `$NAME` and `${NAME}` from Bica's environment; `$$` is a literal `$`. */
function fill(text: string) {
  return text.replace(
    /\$(?:\$|\{([A-Za-z_]\w*)\}|([A-Za-z_]\w*))/g,
    (_, braced?: string, bare?: string) => {
      const name = braced ?? bare;
      if (!name) return '$';
      const value = process.env[name];
      if (!value) throw new Error(`The environment variable ${name} isn't set`);
      return value;
    },
  );
}

function fillAll(values: Record<string, string> = {}) {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, fill(value)]),
  );
}

// HOME first: Bun's homedir() ignores a HOME set at runtime, as tests set it.
function home() {
  return process.env.HOME || homedir();
}

function path(text: string) {
  return text === '~' || text.startsWith('~/')
    ? join(home(), text.slice(1))
    : text;
}

/** The entry as a connection uses it: variables filled in, `~` and `cwd` made whole. */
export function resolved(config: McpServerConfig): McpServerConfig {
  if ('command' in config)
    return {
      ...config,
      command: path(config.command),
      args: config.args?.map(path),
      env: fillAll(config.env),
      cwd: resolve(home(), path(config.cwd ?? '.')),
    };
  const { headers, oauth } = config;
  return {
    ...config,
    headers: fillAll(headers),
    oauth: oauth && {
      ...oauth,
      clientSecret: oauth.clientSecret && fill(oauth.clientSecret),
    },
  };
}

/** HTTP servers sign in with OAuth, unless they send their own `Authorization` header. */
export function usesOAuth(config: McpHttpServerConfig) {
  return !Object.keys(config.headers ?? {}).some(
    (header) => header.toLowerCase() === 'authorization',
  );
}
