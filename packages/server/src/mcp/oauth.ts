import type { McpHttpServerConfig } from '@earendil-works/pi-mcp';
import type {
  McpOAuthClientOptions,
  McpOAuthState,
} from '@earendil-works/pi-mcp/oauth';
import { jsonFile } from '../storage';
import { configs } from './config';

const file = jsonFile<Record<string, { state?: McpOAuthState }>>(
  'mcp-auth.json',
  { initial: () => ({}), secret: true },
);

// One token refresh at a time: a refresh token often works only once.
let refreshing: Promise<unknown> = Promise.resolve();

/** Server `name` as an OAuth client, its sign-in kept in `mcp-auth.json`. */
export function oauthClient(
  name: string,
  { url, oauth }: McpHttpServerConfig,
): McpOAuthClientOptions {
  return {
    serverUrl: url,
    clientName: 'Bica',
    settings: {
      ...oauth,
      authServerMetadataUrl: oauth?.authServerMetadataUrl
        ? new URL(oauth.authServerMetadataUrl)
        : undefined,
    },
    store: {
      load: () => file.read()[`mcp:${name}`]?.state,
      save: async (state) => {
        await file.update((all) => {
          // A refresh still under way must not bring back a removed sign-in.
          const saved = configs()[name];
          if (saved && 'url' in saved && saved.url === url)
            all[`mcp:${name}`] = { state };
        });
      },
      withRefreshLock: (fn) => {
        const next = refreshing.then(fn);
        refreshing = next.catch(() => {});
        return next;
      },
    },
  };
}

export async function forgetSignIn(name: string) {
  await file.update((all) => {
    delete all[`mcp:${name}`];
  });
}
