import { expect, test } from 'bun:test';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { scrub, scrubDeep } from './scrub';

test('errors lose paths, tailnet hosts, emails, and keys before they leave', () => {
  const cases: [string, string][] = [
    [
      `at run (${join(import.meta.dir, '../socket.ts')}:3:7)`,
      'at run (bica/packages/server/src/socket.ts:3:7)',
    ],
    [`${homedir()}/notes/plan.md`, '<path>'],
    ['at run (/Users/alice/work/app/server.ts:3:7)', 'at run (<path>:3:7)'],
    ['ENOENT: /home/bob/.ssh/id', 'ENOENT: <path>'],
    // A workspace outside any home folder, as a harness report names it.
    [
      "task faulted: open '/srv/acme-client/secrets.txt'",
      "task faulted: open '<path>'",
    ],
    ['C:\\Users\\carol\\code\\x.ts', '<path>'],
    ['at C:/Users/carol/code/x.ts', 'at <path>'],
    // Spaces inside a frame or quotes, and paths after a colon.
    [
      'at run (/Users/alice/My Projects/acme/app.ts:3:7)',
      'at run (<path>:3:7)',
    ],
    ["open '/srv/My Docs/a b.txt'", "open '<path>'"],
    ['PATH=/usr/bin:/srv/acme/bin', 'PATH=<path>:<path>'],
    [
      'fetch https://studio.tail1a2b.ts.net:3141/s/12 failed',
      'fetch https://<host>:3141/s/12 failed',
    ],
    ['signed in as dana@example.co.uk', 'signed in as <email>'],
    ['git push ed@studio.tail1a2b.ts.net:repo', 'git push <email>:repo'],
    ['key sk-ant-api03-abcdefghijklmnop refused', 'key <key> refused'],
    // A route, and the binary's own frames, stay.
    ['GET /relay failed', 'GET /relay failed'],
    [
      'fetch https://api.example.com/v1/messages failed',
      'fetch https://api.example.com/v1/messages failed',
    ],
    ['at run (/$bunfs/root/bica:3:7)', 'at run (/$bunfs/root/bica:3:7)'],
    // Bica's own names stay.
    [
      'node_modules/.bun/posthog-node@5.61.1/node_modules/@earendil-works/pi-durable',
      'node_modules/.bun/posthog-node@5.61.1/node_modules/@earendil-works/pi-durable',
    ],
  ];
  for (const [raw, clean] of cases) expect(scrub(raw)).toBe(clean);
  expect(scrub('x'.repeat(5000), 100)).toBe(`${'x'.repeat(100)}…`);
});

test("stack frames lose their paths, and the source lines around them, which could be any file's", () => {
  const frame = {
    filename: '/home/bob/acme/app.ts',
    lineno: 3,
    pre_context: ['const a = 1;'],
    context_line: "const secret = 'zebra';",
    post_context: ['run(secret);'],
  };
  expect(scrubDeep({ frames: [frame] })).toEqual({
    frames: [{ filename: '<path>', lineno: 3 }],
  } as never);
});
