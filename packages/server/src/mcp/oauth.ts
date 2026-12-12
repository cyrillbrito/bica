import type { McpHttpServerConfig } from '@earendil-works/pi-mcp';
import {
  completeMcpSignIn,
  createMcpAuthProvider,
  responseFromRedirectUrl,
  startMcpSignIn,
  type McpOAuthServerStore,
  type McpOAuthSettings,
  type McpOAuthState,
  type McpSignInRedirect,
  type OAuthChallenge,
} from '@earendil-works/pi-mcp/oauth';

import { jsonFile } from '../storage';

interface Saved {
  fingerprint: string;
  state?: McpOAuthState;
  pending?: { redirectUrl: string; authorization: McpSignInRedirect };
}

const file = jsonFile<Record<string, Saved>>('mcp-auth.json', {
  initial: () => ({}),
  secret: true,
});
const bindings = new Map<string, Binding>();
const refreshes = new Map<string, Promise<unknown>>();
const signIns = new Map<string, Promise<unknown>>();

interface Binding {
  fingerprint: string;
  challenge?: OAuthChallenge;
}

function exclusive<T>(
  queue: Map<string, Promise<unknown>>,
  name: string,
  fn: () => Promise<T>,
): Promise<T> {
  const next = (queue.get(name) ?? Promise.resolve()).then(fn);
  const settled = next.catch(() => {});
  queue.set(name, settled);
  void settled.then(() => {
    if (queue.get(name) === settled) queue.delete(name);
  });
  return next;
}

function client(name: string, config: McpHttpServerConfig) {
  const snapshot = structuredClone(config);
  const fingerprint = new Bun.CryptoHasher('sha256')
    .update(
      JSON.stringify({
        url: snapshot.url,
        headers: snapshot.headers,
        oauth: snapshot.oauth,
      }),
    )
    .digest('hex');
  let binding = bindings.get(name);
  if (binding?.fingerprint !== fingerprint) {
    binding = { fingerprint };
    bindings.set(name, binding);
  }
  const own = binding;
  // Prefixing keeps names such as __proto__ ordinary JSON keys.
  const key = `mcp:${name}`;
  const current = () => bindings.get(name) === own;
  const saved = () => {
    const value = file.read()[key];
    return current() && value?.fingerprint === fingerprint ? value : undefined;
  };
  async function change(fn: (value: Saved) => void) {
    await file.update((all) => {
      if (!current())
        throw new Error('MCP configuration changed; sign in again');
      const value =
        all[key]?.fingerprint === fingerprint ? all[key]! : { fingerprint };
      fn(value);
      all[key] = value;
    });
  }
  const store: McpOAuthServerStore = {
    load: () => saved()?.state,
    save: (state) =>
      change((value) => {
        value.state = state;
      }),
    // claimDataDir allows only one Bica process to use this store.
    withRefreshLock: (fn) => exclusive(refreshes, name, fn),
  };
  const settings: McpOAuthSettings = {
    ...snapshot.oauth,
    authServerMetadataUrl: snapshot.oauth?.authServerMetadataUrl
      ? new URL(snapshot.oauth.authServerMetadataUrl)
      : undefined,
  };
  return {
    options: { serverUrl: snapshot.url, store, settings, clientName: 'Bica' },
    binding: own,
    saved,
    change,
  };
}

export function authProvider(name: string, config: McpHttpServerConfig) {
  const context = client(name, config);
  return createMcpAuthProvider({
    ...context.options,
    settings: () => context.options.settings,
    onChallenge: (challenge) => {
      context.binding.challenge = challenge;
    },
  });
}

// Settings → Tools took MCP sign-in from `/settings`. Until no client asks
// for the old path, a server takes both, so a client and server of either
// version still sign in, and a sign-in started on one finishes on the other.
const CALLBACK_PATHS = ['/settings/tools', '/settings'];

// The page that lands on `/settings` moves to `/settings/tools`, query and
// all, so a pasted URL may name either path. Both are this server's own
// pages on the same origin, so the pending one stands in for it.
function asPending(pasted: string, pending: string) {
  try {
    const url = new URL(pasted.trim());
    const want = new URL(pending);
    if (
      url.origin === want.origin &&
      CALLBACK_PATHS.includes(url.pathname) &&
      CALLBACK_PATHS.includes(want.pathname)
    )
      url.pathname = want.pathname;
    return url.href;
  } catch {
    return pasted;
  }
}

// The socket must additionally require the browser's own origin: this helper
// has no request to compare it with. No listener is opened on the dev machine.
function callbackUrl(value: string) {
  const url = new URL(value);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    !(url.protocol === 'https:' || (url.protocol === 'http:' && loopback)) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !CALLBACK_PATHS.includes(url.pathname)
  )
    throw new Error(
      'MCP callback must be HTTPS (or HTTP on localhost), at /settings/tools, without credentials, query, or fragment',
    );
  return url.href;
}

export function startSignIn(
  name: string,
  config: McpHttpServerConfig,
  redirectUrl: string,
) {
  const redirect = callbackUrl(redirectUrl);
  const context = client(name, config);
  return exclusive(signIns, name, async () => {
    await context.change((value) => {
      delete value.pending;
    });
    const started = await startMcpSignIn({
      ...context.options,
      redirectUrl: redirect,
      challenge: context.binding.challenge,
    });
    if (started.kind === 'redirect') {
      await context.change((value) => {
        value.pending = { redirectUrl: redirect, authorization: started };
      });
    }
    return started;
  });
}

export function completeSignIn(
  name: string,
  config: McpHttpServerConfig,
  pastedUrl: string,
) {
  const context = client(name, config);
  return exclusive(signIns, name, async () => {
    const pending = context.saved()?.pending;
    if (!pending)
      throw new Error('No pending MCP sign-in; start sign-in again');
    const response = responseFromRedirectUrl(
      asPending(pastedUrl, pending.redirectUrl),
      pending.authorization,
    );
    await completeMcpSignIn({ ...context.options, ...pending, response });
    await context.change((value) => {
      delete value.pending;
    });
    context.binding.challenge = undefined;
  });
}

export async function clearAuth(name: string) {
  // In-flight refreshes must not resurrect credentials after Disconnect.
  bindings.delete(name);
  await file.update((all) => {
    delete all[`mcp:${name}`];
  });
}
