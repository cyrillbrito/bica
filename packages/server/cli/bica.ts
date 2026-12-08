// Bica's production server. Both ways to run a build start here: start.ts
// from the repo, and the `bica` binary that cli/build.ts compiles with the
// client and codemode's files embedded. The Mac app runs that binary.
import { homedir } from 'node:os';
import { extname, join } from 'node:path';
import { parseArgs } from 'node:util';

import type { BuildCommit } from '@bica/shared/protocol';
import { TELEMETRY_DOCS } from '@bica/shared/telemetry';

/** The server and the built app, and in the binary the paths of codemode's embedded files. */
export interface Build {
  runs: 'start' | 'binary';
  /** The release version, set by the release workflow; source builds are 0.0.0. */
  version?: string;
  /** The commit the binary was built from; start.ts reads it at start. */
  commit?: BuildCommit;
  /** The repo it was built in, to count the commits it gained since. */
  source?: string;
  /** The server, packages/server/src/serve.ts. */
  load: () => Promise<typeof import('../src/serve')>;
  /** URL path, such as `/assets/app.js`, to the file of Vite's build, dist/client. */
  client: Record<string, string>;
  wasm?: string;
  worker?: string;
}

const HELP = `Usage: bica [--port <port>]

  --port <port>  port to listen on, default 3141
  -v, --version  print the version
  -h, --help     show this

Data lives in ~/.bica/data, or in BICA_DATA_DIR.`;

// Printed once per data folder, the first time telemetry is on.
const NOTICE = `
  Bica sends anonymous usage data and its own errors, to see what to fix
  and build next: counts, durations, and which features run. Never your
  prompts, code, file names, or paths.
  Turn it off in Settings, or set DO_NOT_TRACK=1. More: ${TELEMETRY_DOCS}
`;

export async function run(build: Build) {
  const { values } = parseArgs({
    options: {
      port: { type: 'string', default: '3141' },
      version: { type: 'boolean', short: 'v' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) return console.log(HELP);
  if (values.version) return console.log(build.version ?? '0.0.0');
  const port = Number(values.port);
  if (!Number.isInteger(port)) return fail(`Not a port: ${values.port}`);

  // Set before the server loads: its modules read them once.
  process.env.BICA_DATA_DIR ||= join(homedir(), '.bica/data');
  if (build.wasm) process.env.BICA_CODEMODE_WASM = build.wasm;
  if (build.worker) process.env.BICA_CODEMODE_WORKER = build.worker;

  const { serve } = await build.load();
  // Loaded here, not at the top: it reads BICA_DATA_DIR as it loads.
  const telemetry = await import('../src/telemetry/telemetry');
  try {
    serve(port, (req) => sendClient(build.client, req), {
      runs: build.runs,
      commit: build.commit,
      source: build.source,
    });
  } catch (error) {
    return fail(
      (error as NodeJS.ErrnoException).code === 'EADDRINUSE'
        ? `Port ${port} is in use. Pick another with --port.`
        : (error as Error).message,
    );
  }
  console.log(`Bica running on http://localhost:${port}`);
  if (await telemetry.noticeDue()) console.log(NOTICE);
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function sendClient(client: Record<string, string>, req: Request) {
  const { pathname } = new URL(req.url);
  // A page's URL, such as /s/<id>, gets the app, which routes in the browser.
  const path =
    client[pathname] ?? (extname(pathname) ? undefined : client['/index.html']);
  if (!path || (req.method !== 'GET' && req.method !== 'HEAD'))
    return new Response(null, { status: 404 });
  const file = Bun.file(path);
  // Text shrinks about 3x, which the phone feels on a slow link.
  const gzip =
    /\.(html|js|css|json|svg|wasm)$/.test(path) &&
    /\bgzip\b/.test(req.headers.get('accept-encoding') ?? '');
  return new Response(gzip ? Bun.gzipSync(await file.bytes()) : file, {
    headers: {
      'Content-Type': file.type,
      ...(gzip && { 'Content-Encoding': 'gzip' }),
      // Vite hashes the names of what it puts in assets/.
      'Cache-Control': pathname.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=0, must-revalidate',
    },
  });
}
