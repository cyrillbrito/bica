import { afterAll, expect, test } from 'bun:test';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = await mkdtemp(join(tmpdir(), 'bica-mcp-oauth-'));
process.env.BICA_DATA_DIR = root;
const { authProvider, clearAuth, completeSignIn, startSignIn } =
  await import('./oauth');
let exchanges = 0;
let refreshes = 0;
let heldRefresh: { started: () => void; released: Promise<void> } | undefined;
const server = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/.well-known/oauth-protected-resource')) {
      return Response.json({
        resource: `${url.origin}/mcp`,
        authorization_servers: [url.origin],
      });
    }
    if (
      url.pathname === '/metadata' ||
      url.pathname.startsWith('/.well-known/')
    ) {
      return Response.json({
        issuer: url.origin,
        authorization_endpoint: `${url.origin}/authorize`,
        token_endpoint: `${url.origin}/token`,
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none'],
      });
    }
    if (url.pathname === '/token') {
      const body = new URLSearchParams(await request.text());
      if (body.get('grant_type') === 'refresh_token') {
        refreshes++;
        if (heldRefresh) {
          heldRefresh.started();
          await heldRefresh.released;
        }
      } else {
        exchanges++;
        if (
          !body.get('code_verifier') ||
          !['/settings/tools', '/settings'].some(
            (path) =>
              body.get('redirect_uri') === `https://browser.example${path}`,
          )
        ) {
          return Response.json({ error: 'invalid_grant' }, { status: 400 });
        }
      }
      return Response.json({
        access_token: `access-${exchanges}-${refreshes}`,
        refresh_token: `refresh-${exchanges}-${refreshes}`,
        token_type: 'Bearer',
        expires_in: 3600,
      });
    }
    return new Response(null, { status: 404 });
  },
});
const config = {
  url: `${server.url.origin}/mcp`,
  oauth: {
    clientId: 'test-client',
    authServerMetadataUrl: `${server.url.origin}/metadata`,
  },
};
const redirectUrl = 'https://browser.example/settings/tools';

async function begin(name: string, redirect = redirectUrl) {
  const result = await startSignIn(name, config, redirect);
  if (result.kind !== 'redirect') throw new Error('Expected browser sign-in');
  const url = new URL(result.authorizationUrl);
  expect(url.searchParams.get('redirect_uri')).toBe(redirect);
  expect(url.searchParams.get('code_challenge_method')).toBe('S256');
  const callback = new URL(redirect);
  callback.searchParams.set('state', url.searchParams.get('state')!);
  callback.searchParams.set('code', 'test-code');
  return callback;
}

afterAll(async () => {
  await server.stop(true);
  await rm(root, { recursive: true, force: true });
});

test('a pasted callback signs in after a restart and secrets stay private', async () => {
  const callback = await begin('persistent');
  const child = Bun.spawn(
    [
      process.execPath,
      '--eval',
      `
    const { completeSignIn, authProvider } = await import(${JSON.stringify(join(import.meta.dir, 'oauth.ts'))});
    const config = ${JSON.stringify(config)};
    await completeSignIn('persistent', config, ${JSON.stringify(callback.href)});
    console.log(await authProvider('persistent', config).token());
  `,
    ],
    {
      env: { ...process.env, BICA_DATA_DIR: root },
      stdout: 'pipe',
      stderr: 'pipe',
    },
  );
  const output = await new Response(child.stdout).text();
  const error = await new Response(child.stderr).text();
  expect(await child.exited, error).toBe(0);
  expect(output.trim()).toMatch(/^access-\d+-\d+$/);
  expect((await stat(join(root, 'mcp-auth.json'))).mode & 0o777).toBe(0o600);
});

test('wrong callbacks and superseded sign-ins never exchange an authorization code', async () => {
  const old = await begin('callbacks');
  const callback = await begin('callbacks');
  const before = exchanges;
  for (const value of [
    old.href,
    callback.href.replace('browser.example', 'other.example'),
    callback.href.replace('/settings/tools', '/settings/general'),
    callback.href.replace('test-code', ''),
    'not a URL',
  ]) {
    const error = await completeSignIn('callbacks', config, value).then(
      () => undefined,
      (error: unknown) => error,
    );
    expect(error).toBeInstanceOf(Error);
  }
  expect(exchanges).toBe(before);
  await completeSignIn('callbacks', config, callback.href);
  expect(await authProvider('callbacks', config).token()).toMatch(/^access-/);
  const repeated = await completeSignIn(
    'callbacks',
    config,
    callback.href,
  ).then(
    () => undefined,
    (error: unknown) => error,
  );
  expect(String(repeated)).toContain('No pending');
});

test('a sign-in started at either settings path finishes from either', async () => {
  // An older client asks for /settings, and the newer page moves its query
  // to /settings/tools before it's pasted.
  const old = await begin('old-path', 'https://browser.example/settings');
  await completeSignIn(
    'old-path',
    config,
    old.href.replace('/settings', '/settings/tools'),
  );
  expect(await authProvider('old-path', config).token()).toMatch(/^access-/);

  const current = await begin('new-path');
  await completeSignIn(
    'new-path',
    config,
    current.href.replace('/settings/tools', '/settings'),
  );
  expect(await authProvider('new-path', config).token()).toMatch(/^access-/);
});

test('tokens are isolated by server name and configuration and Disconnect removes them', async () => {
  const callback = await begin('isolated');
  await completeSignIn('isolated', config, callback.href);
  const provider = authProvider('isolated', config);
  expect(await provider.token()).toMatch(/^access-/);
  expect(await authProvider('other-name', config).token()).toBeUndefined();
  expect(
    await authProvider('isolated', {
      ...config,
      url: `${server.url.origin}/other`,
    }).token(),
  ).toBeUndefined();
  expect(await provider.token()).toBeUndefined();
  expect(
    await authProvider('isolated', {
      ...config,
      oauth: { ...config.oauth, clientId: 'another-client' },
    }).token(),
  ).toBeUndefined();
  await clearAuth('isolated');
  expect(await authProvider('isolated', config).token()).toBeUndefined();
});

test('concurrent connections rotate a rejected refresh token only once', async () => {
  const callback = await begin('refresh');
  await completeSignIn('refresh', config, callback.href);
  const first = authProvider('refresh', config);
  const second = authProvider('refresh', config);
  const token = await first.token();
  const before = refreshes;
  const context = {
    serverUrl: new URL(config.url),
    token,
    response: new Response(null, { status: 401 }),
    fetch: globalThis.fetch,
  };
  await Promise.all([
    first.onUnauthorized!(context),
    second.onUnauthorized!(context),
  ]);
  expect(refreshes).toBe(before + 1);
  expect(await first.token()).not.toBe(token);
  expect(await second.token()).toBe(await first.token());
});

test('Disconnect during a refresh cannot restore the removed sign-in', async () => {
  const callback = await begin('disconnecting');
  await completeSignIn('disconnecting', config, callback.href);
  const provider = authProvider('disconnecting', config);
  const token = await provider.token();
  const started = Promise.withResolvers<void>();
  const released = Promise.withResolvers<void>();
  heldRefresh = {
    started: () => started.resolve(),
    released: released.promise,
  };
  const refreshing = provider.onUnauthorized!({
    serverUrl: new URL(config.url),
    token,
    response: new Response(null, { status: 401 }),
    fetch: globalThis.fetch,
  });
  const result = refreshing.then(
    () => undefined,
    (error: unknown) => error,
  );
  try {
    await started.promise;
    await clearAuth('disconnecting');
  } finally {
    released.resolve();
    heldRefresh = undefined;
  }
  expect(await result).toBeInstanceOf(Error);
  expect(await authProvider('disconnecting', config).token()).toBeUndefined();
});

test('sign-in refuses insecure or non-settings callback destinations', () => {
  for (const value of [
    'http://browser.example/settings/tools',
    'https://browser.example/other',
    'https://user:password@browser.example/settings/tools',
    'https://browser.example/settings/tools?secret=1',
    'https://browser.example/settings/tools#fragment',
    'javascript:alert(1)',
  ]) {
    expect(() => startSignIn('invalid', config, value)).toThrow();
  }
});
