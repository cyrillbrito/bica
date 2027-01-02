// The Bica under test, with the built client and its fixtures. Runs in the
// container only (inside.ts starts it).
import { Glob } from 'bun';
import { extname, join } from 'node:path';
import { startBica } from '@bica/server/src/testing/bica';

import { seed } from './fixtures';
import { capCalls, fakeModel, useGateway } from './model';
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
  port: Number(port),
  // Slow enough to click on a reply while it streams.
  tokensPerSecond: 200,
  env: { PI_MODEL: model },
  client: (req) => {
    const { pathname } = new URL(req.url);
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
(await bica.provider('openai')).reply(...answers);
if (model !== FAKE) useGateway(models, model.split('/')[1]!);
await seed(bica);

// The fixtures are free: the cap is for what the clicks start.
const cap = capCalls(models, Number(maxCalls));
setInterval(() => void Bun.write(callsFile, String(cap.made())), 500);
console.log('ready');
