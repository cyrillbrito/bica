// Runs in the container: plants a bug if asked, starts Bica, lets Bombadil
// loose on it, and writes what happened to /out. run.ts starts it.
import { join } from 'node:path';

import { bugs, type Bug } from './spec/bugs';
import { known } from './spec/known';
import { FAKE, type Job, type Outcome, type Summary } from './summary';

const OUT = '/out';
const PORT = 3199;
const CALLS = '/tmp/model-calls';
const repo = join(import.meta.dir, '../../..');
const spec = join(import.meta.dir, 'spec');
const job = JSON.parse(process.argv[2]!) as Job;

const summary = await run().catch((error) => ({ failed: String(error) }));
await Bun.write(join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
process.exit(0);

async function run(): Promise<Summary> {
  if (job.bug) await plant(job.rule as keyof typeof bugs);
  const server = await start();
  const failed = await explore();
  const alive = await fetch(`http://127.0.0.1:${PORT}/health`)
    .then((r) => r.ok)
    .catch(() => false);
  server.kill();
  const summary = await read();
  if (!alive)
    summary.failed = 'Bica’s server died during the run: see server.log';
  else if (failed) summary.failed = failed;
  return summary;
}

async function plant(rule: keyof typeof bugs) {
  const bug = bugs[rule];
  const file = join(repo, bug.file);
  const code = await Bun.file(file).text();
  if (code.split(bug.find).length !== 2)
    throw new Error(
      `The bug for ${rule} no longer fits ${bug.file}: update it in bugs.ts`,
    );
  await Bun.write(
    file,
    code.replace(bug.find, () => bug.replace),
  );
  if (bug.file.startsWith('packages/server/')) return;
  const build = await Bun.$`bun run build --minify false`
    .cwd(repo)
    .nothrow()
    .quiet();
  await Bun.write(join(OUT, 'build.log'), build.stdout + '\n' + build.stderr);
  if (build.exitCode) throw new Error('The build failed: see build.log');
}

async function start() {
  const log = join(OUT, 'server.log');
  const server = Bun.spawn(
    [
      'bun',
      join(import.meta.dir, 'server.ts'),
      String(PORT),
      job.model,
      String(job.maxCalls),
      CALLS,
    ],
    { stdout: Bun.file(log), stderr: Bun.file(join(OUT, 'server.err.log')) },
  );
  const deadline = Date.now() + 60_000;
  while (!(await Bun.file(log).text()).includes('ready')) {
    if (server.exitCode !== null || Date.now() > deadline)
      throw new Error(
        `Bica didn't start:\n${await Bun.file(join(OUT, 'server.err.log')).text()}`,
      );
    await Bun.sleep(100);
  }
  return server;
}

/** Runs Bombadil, and returns why it broke, if it did. */
async function explore() {
  const bug: Bug | undefined = job.bug
    ? bugs[job.rule as keyof typeof bugs]
    : undefined;
  let entry = join(spec, 'spec.ts');
  if (job.rule) {
    entry = '/tmp/one-rule.ts';
    await Bun.write(
      entry,
      `export { explore } from '${spec}/actions.ts';\nexport { ${job.rule} } from '${spec}/rules.ts';\n`,
    );
  }
  const bombadil = Bun.spawn(
    [
      'bunx',
      'bombadil',
      'browser',
      'test',
      '--headless',
      '--no-sandbox',
      `--time-limit=${job.seconds}s`,
      `--output-path=${OUT}/trace.bin`,
      ...(job.model === FAKE ? [] : ['--cookie=real-model=1']),
      // Bica's own bug would end a run that looks for the planted one.
      ...(bug && !bug.says ? ['--exit-on-violation'] : []),
      `http://127.0.0.1:${PORT}/`,
      entry,
    ],
    {
      cwd: join(import.meta.dir, '..'),
      stdout: Bun.file(join(OUT, 'bombadil.log')),
      stderr: Bun.file(join(OUT, 'bombadil.err.log')),
      // It stops by itself. This is for a browser that hangs.
      timeout: (job.seconds + 60) * 1000,
    },
  );
  const code = await bombadil.exited;
  // 2 means a rule broke, which the trace tells in full.
  if (code !== 0 && code !== 2)
    return `Bombadil stopped with exit code ${code}: see bombadil.log and bombadil.err.log`;
}

interface State {
  error?: undefined;
  action?: undefined;
  index: number;
  metadata: {
    timestamp: number;
    action: string | Record<string, { name?: string }> | null;
    state: { url: string };
    snapshots: { name: string; value: unknown }[];
    violations: { name: string; violation: unknown }[];
  };
}

interface End {
  index?: undefined;
  metadata?: undefined;
  /** What it was doing when it stopped. */
  action?: unknown;
  error: { kind: string };
}

/** Reads the trace: what ran, where it went, and what broke. */
async function read(): Promise<Summary> {
  const actions: Record<string, number> = {};
  const source = await Bun.file(join(spec, 'actions.ts')).text();
  const custom = [...source.matchAll(/registerCustomAction\(\s*'(\w+)'/g)].map(
    (m) => m[1]!,
  );
  // Our own drags use Bombadil's action, for the real mouse.
  custom.push('MouseDrag');
  for (const name of custom) actions[name] = 0;
  const screens: Record<string, number> = {};
  const broken: Summary['broken'] = {};
  const findings: Record<string, number> = {};
  let first = 0;
  let states = 0;
  let stopped: string | undefined;

  const trace = Bun.spawn(
    ['bunx', 'bombadil', 'trace', `${OUT}/trace.bin`, '--json'],
    {
      cwd: join(import.meta.dir, '..'),
      stderr: 'inherit',
    },
  );
  for await (const line of lines(trace.stdout)) {
    const {
      index,
      metadata,
      error,
      action: last,
    } = JSON.parse(line) as State | End;
    // The last line says why it stopped.
    if (!metadata) {
      if (error.kind === 'stalled')
        stopped = `the page froze for a minute after ${JSON.stringify(last)}`;
      else if (error.kind !== 'time_limit') stopped = JSON.stringify(error);
      continue;
    }
    const { action, state, snapshots, violations } = metadata;
    first ||= metadata.timestamp;
    states++;
    if (action) {
      const [kind, details] =
        typeof action === 'string' ? [action] : Object.entries(action)[0]!;
      const name = kind === 'Custom' ? details!.name! : kind!;
      actions[name] = (actions[name] ?? 0) + 1;
    }
    const screen = screenOf(state.url);
    screens[screen] = (screens[screen] ?? 0) + 1;
    for (const { name, value } of snapshots)
      if (name === 'consoleErrors' || name === 'uncaughtErrors')
        for (const error of value as string[])
          for (const { finding, pattern } of known)
            if (pattern.test(error))
              findings[finding] = (findings[finding] ?? 0) + 1;
    for (const { name, violation } of violations) {
      broken[name] ??= {
        states: 0,
        state: index,
        seconds: Math.round((metadata.timestamp - first) / 1e6),
        screen,
        saw: seen(violation),
        screenshot: await screenshot(index),
        cases: {},
      };
      broken[name].states++;
      const wrong = outcome(snapshots);
      if (wrong)
        broken[name].cases[wrong] ??= {
          seconds: Math.round((metadata.timestamp - first) / 1e6),
          screenshot: await screenshot(index),
        };
    }
  }
  const calls = Bun.file(CALLS);
  return {
    failed: stopped && `Bombadil stopped early: ${stopped}`,
    actions,
    missing: custom.filter(
      (name) =>
        !actions[name] &&
        // It needs a Bica with no provider, and Claude is one.
        !(name === 'startFresh' && job.model !== FAKE),
    ),
    screens,
    broken,
    findings,
    states,
    modelCalls: (await calls.exists()) ? Number(await calls.text()) : 0,
  };
}

async function* lines(stream: ReadableStream<Uint8Array>) {
  let rest = '';
  const decoder = new TextDecoder();
  for await (const chunk of stream) {
    const parts = (rest + decoder.decode(chunk, { stream: true })).split('\n');
    rest = parts.pop()!;
    yield* parts;
  }
  if (rest) yield rest;
}

/** A URL's page, with ids left out: `/s/12` is `/s/:id`. */
function screenOf(url: string) {
  return new URL(url).pathname.replace(/^\/(s|t|b|p|artifacts)\/.+/, '/$1/:id');
}

async function screenshot(state: number) {
  const dir = join(OUT, 'screenshots');
  await Bun.$`bunx bombadil trace ${OUT}/trace.bin --state ${state} --screenshots ${dir}`
    .cwd(join(import.meta.dir, '..'))
    .quiet()
    .nothrow();
  const [file] = new Bun.Glob(`${state}.*`).scanSync(dir);
  return file && `screenshots/${file}`;
}

/** What the last custom action did, and what went wrong, if anything did. */
function outcome(snapshots: State['metadata']['snapshots']) {
  const last = snapshots.find((s) => s.name === 'outcome')
    ?.value as Outcome | null;
  return last?.wrong ? `${last.on}: ${last.wrong}` : undefined;
}

/** The cells a broken rule read. None when a deadline passed. */
function seen(violation: unknown) {
  const cells = new Map<string, string>();
  JSON.stringify(violation, (key, value) => {
    if (key === 'snapshots' && Array.isArray(value))
      for (const cell of value as { name: string; value: unknown }[])
        cells.set(cell.name, JSON.stringify(cell.value).slice(0, 300));
    return value;
  });
  return Object.fromEntries(cells);
}
