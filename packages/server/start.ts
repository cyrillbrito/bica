// `bun run start`: the built copy from the repo, through the same entry and
// data folder as the `bica` binary.
import { Glob } from 'bun';
import { join } from 'node:path';

import { run } from './cli/bica.ts';

const dir = join(import.meta.dir, '../client/dist/client');

await run({
  runs: 'start',
  load: () => import('./src/serve.ts'),
  client: Object.fromEntries(
    [...new Glob('**/*').scanSync(dir)].map((path) => [
      `/${path}`,
      join(dir, path),
    ]),
  ),
});
