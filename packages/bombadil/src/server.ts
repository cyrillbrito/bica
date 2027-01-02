// The Bica under test, with the built client and its fixtures. Runs in the
// container only (inside.ts starts it).
import { Glob } from 'bun';
import { extname, join } from 'node:path';
import { startBica } from '@bica/server/src/testing/bica';

import { seed } from './fixtures';
import { capCalls, fakeModel, INSTANT, useGateway } from './model';
import { ROOT } from './spec/links';
import { FAKE } from './summary';

const [port, model, maxCalls, callsFile] = process.argv.slice(2) as [
  string,
  string,
  string,
  string,
];

const dir = join(import.meta.dir, '../../client/dist/client');
const files = new Set([...new Glob('**/*').scanSync(dir)].map((p) => `/${p}`));

const bica = await startBica({
  root: ROOT,
  port: Number(port),
  // Slow enough to click on a reply while it streams.
  tokensPerSecond: 200,
  env: { PI_MODEL: model },
  client: (req) => {
    const { pathname } = new URL(req.url);
    if (pathname === '/testing/changes') return changes(req);
    if (pathname === '/testing/sign-out') return signOut();
    if (files.has(pathname)) return new Response(Bun.file(join(dir, pathname)));
    if (extname(pathname)) return new Response(null, { status: 404 });
    return new Response(Bun.file(join(dir, 'index.html')));
  },
});
const { models } = await import('@bica/server/src/models/registry');

const answers = Array.from({ length: 50_000 }, () => fakeModel);
bica.reply(...answers);
// The fixtures use it, and without a signed-in provider every visit to `/`
// goes to setup.
async function signIn() {
  (await bica.provider(INSTANT.provider)).reply(...answers);
}
await signIn();
let back: Timer | undefined;
if (model !== FAKE) useGateway(models, model.split('/')[1]!);
await seed(bica);
const tab = await bica.connect();
const sessions = tab.watch('sessions', {});
await sessions.until(() => true);

// The fixtures are free: the cap is for what the clicks start.
const cap = capCalls(models, Number(maxCalls));
setInterval(() => void Bun.write(callsFile, String(cap.made())), 500);
console.log('ready');

/** What git itself says has changed in a page's workspace, for changesShowEveryFile. */
async function changes(req: Request) {
  const { searchParams } = new URL(req.url);
  const page = new URL(searchParams.get('page')!, req.url);
  const id = /^\/s\/(.+)/.exec(page.pathname)?.[1];
  const cwd = id
    ? sessions.value?.find((s) => s.id === id)?.cwd
    : page.searchParams.get('w');
  const git =
    await Bun.$`git -C ${cwd ?? ''} status --porcelain --untracked-files=all -z`
      .nothrow()
      .quiet();
  if (!cwd || git.exitCode) return Response.json(null);
  const parts = git.stdout.toString().split('\0').filter(Boolean);
  const files: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    files.push(parts[i]!.slice(3));
    // A renamed file's old name follows it.
    if (/^(R|.R)/.test(parts[i]!)) i++;
  }
  return Response.json(files);
}

/** Leaves Bica with no provider for a while, as on a new install. */
async function signOut() {
  clearTimeout(back);
  await tab.request('account.signOut', { id: INSTANT.provider });
  back = setTimeout(() => void signIn(), 10_000);
  return new Response();
}
