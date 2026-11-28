import { afterAll, expect, setSystemTime, test } from 'bun:test';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const root = await mkdtemp(join(tmpdir(), 'bica-log-'));
process.env.HOME = root;
process.env.BICA_DATA_DIR = join(root, 'data');
const { WS_LOG, wsLogger } = await import('./ws-log');
afterAll(async () => {
  setSystemTime();
  await rm(root, { recursive: true, force: true });
});

test('MCP configuration and sign-in replies stay private even when logging starts midway through a request', async () => {
  const logger = wsLogger();
  const start = Date.now();
  setSystemTime(start);
  logger(
    'in',
    JSON.stringify({
      type: 'request',
      id: 'sign-in',
      call: 'mcp.signIn',
      args: { redirectUrl: 'https://example.com/settings' },
    }),
  );
  await mkdir(dirname(WS_LOG), { recursive: true });
  await Bun.write(WS_LOG, '');
  setSystemTime(start + 2000);
  logger(
    'out',
    JSON.stringify({
      type: 'reply',
      id: 'sign-in',
      ok: true,
      value: {
        authorizationUrl: 'https://example.com/authorize?state=private-state',
      },
    }),
  );
  logger(
    'in',
    JSON.stringify({
      type: 'request',
      id: 'save',
      call: 'mcp.save',
      args: { config: { env: { TOKEN: 'private-token' } } },
    }),
  );
  logger(
    'out',
    JSON.stringify({ type: 'reply', id: 'save', ok: true, value: null }),
  );
  logger(
    'in',
    JSON.stringify({
      type: 'request',
      id: 'ordinary',
      call: 'fs.dirs',
      args: {},
    }),
  );
  const saved = await Bun.file(WS_LOG).text();
  expect(saved).not.toContain('private-state');
  expect(saved).not.toContain('private-token');
  expect(saved).toContain('redacted');
  expect(saved).toContain('fs.dirs');
});
