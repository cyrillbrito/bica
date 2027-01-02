// Random testing of the whole app with Bombadil, in a container with no
// network: `bun run test:bombadil` from the root. AGENTS.md explains it.
import { mkdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';

import { bugs, type Bug } from './spec/bugs';
import { FAKE, type Job, type Summary } from './summary';

// Where the Claude sign-in for these runs stays, apart from your own Bica's.
const SIGN_IN = '--volume=bica-bombadil-sign-in:/sign-in';
// Each one runs a browser and a build, and a starved one misses deadlines.
const AT_ONCE = 3;
const CODE = `--volume=${import.meta.dir}:/bica/packages/bombadil/src:ro`;
const GATEWAY = '/bica/packages/bombadil/src/gateway.ts';

const { values: options } = parseArgs({
  options: {
    time: { type: 'string' },
    rule: { type: 'string' },
    'sign-in': { type: 'boolean', default: false },
    bugs: { type: 'boolean', default: false },
    model: { type: 'string', default: FAKE },
    'max-calls': { type: 'string' },
  },
});
const root = join(import.meta.dir, '../../..');
const names = Object.keys(bugs);

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

const [, amount, unit] =
  /^(\d+)(s|m|h)$/.exec(options.time ?? (options.bugs ? '2m' : '1m')) ??
  stop('--time takes a number and s, m, or h, such as 90s or 10m');
const seconds = Number(amount) * { s: 1, m: 60, h: 3600 }[unit as 's'];
if (options.rule && !names.includes(options.rule))
  stop(`No rule ${options.rule}. There are: ${names.join(', ')}`);

const [provider, claude] = options.model.split('/');
const real = options.model !== FAKE;
if (real && (provider !== 'anthropic' || !claude))
  stop('--model takes a Claude model, such as anthropic/claude-haiku-5-5');
if (real && options.bugs) stop('Planted bugs need only the fake model');
// The fake model is free, so its limit only ends a runaway.
const maxCalls = options['max-calls'] ?? (real ? '300' : '20000');
if (!/^\d+$/.test(maxCalls)) stop('--max-calls takes a number');

const out = join(
  import.meta.dir,
  '../out',
  new Date().toISOString().slice(0, 19).replaceAll(':', '-'),
);
await mkdir(out, { recursive: true });
const image = await build();
const job = {
  seconds,
  model: options.model,
  maxCalls: Number(maxCalls),
};

if (options['sign-in']) process.exitCode = await signIn();
else process.exitCode = options.bugs ? await plantBugs() : await test();

async function build() {
  console.log('Building the image, which takes minutes the first time…');
  // A tag per worktree: two sharing one would swap each other's image.
  const tag = `bica-bombadil-test:${Bun.hash(root).toString(36)}`;
  const built =
    await Bun.$`docker build --tag=${tag} --file=${join(import.meta.dir, '../Dockerfile')} ${root}`
      .nothrow()
      .quiet();
  if (built.exitCode)
    stop(`${built.stderr.toString()}\nThe image did not build`);
  return tag;
}

/** Signs in to Claude for real-model runs, in your terminal. */
async function signIn() {
  return Bun.spawn(
    [
      'docker',
      'run',
      '--rm',
      '-it',
      SIGN_IN,
      CODE,
      image,
      'bun',
      GATEWAY,
      'sign-in',
    ],
    { stdio: ['inherit', 'inherit', 'inherit'] },
  ).exited;
}

/** Starts what a real model is reached through, and returns how to stop it. */
async function openGateway() {
  const name = `bica-bombadil-${process.pid}`;
  const close = async () => {
    await Bun.$`docker rm --force ${name}`.quiet().nothrow();
    await Bun.$`docker volume rm ${name}`.quiet().nothrow();
  };
  process.once('SIGINT', () => void close().then(() => process.exit(1)));
  const flags = [
    '--init',
    SIGN_IN,
    `--volume=${name}:/gateway`,
    `--volume=${out}:/out`,
    CODE,
  ];
  await Bun.$`docker run --detach --name=${name} ${flags} ${image} bun ${GATEWAY} serve ${claude!} ${job.maxCalls}`.quiet();
  for (let tries = 0; tries < 100; tries++) {
    const log = await Bun.$`docker logs ${name}`.quiet().text();
    if (log.includes('ready'))
      return { volume: `--volume=${name}:/gateway`, close };
    if (log.includes('not signed in')) {
      await close();
      return stop('Sign in to Claude first: bun run test:bombadil --sign-in');
    }
    await Bun.sleep(100);
  }
  await close();
  return stop('The gateway to Claude did not start');
}

/** One container: no network, and only the code and its output folder. */
async function contain(
  job: Job,
  dir: string,
  more: string[] = [],
): Promise<Summary> {
  await mkdir(dir, { recursive: true });
  const { exited } = Bun.spawn(
    [
      'docker',
      'run',
      '--rm',
      '--init',
      '--network=none',
      '--shm-size=1g',
      CODE,
      `--volume=${dir}:/out`,
      ...more,
      image,
      'bun',
      '/bica/packages/bombadil/src/inside.ts',
      JSON.stringify(job),
    ],
    { stdout: 'inherit', stderr: 'inherit' },
  );
  const code = await exited;
  const summary = Bun.file(join(dir, 'summary.json'));
  if (!(await summary.exists())) stop(`The container stopped with ${code}`);
  return summary.json();
}

/** Every rule on the real app. 1: the run is no good. 2: a rule broke. */
async function test() {
  console.log(`Exploring for ${options.time ?? '1m'}…`);
  const gateway = real ? await openGateway() : undefined;
  const summary = await contain(
    { ...job, rule: options.rule, bug: false },
    out,
    gateway && [gateway.volume],
  );
  await gateway?.close();
  if (gateway && !summary.failed) summary.failed = await claudeFailed();
  const problem = report(summary, out);
  if (problem) return 1;
  return Object.keys(summary.broken).length ? 2 : 0;
}

/** Why Claude's answers can't be used, if most of them failed. */
async function claudeFailed() {
  const answers = [];
  for await (const file of new Bun.Glob('answers/*.json').scan(out))
    answers.push(
      (await Bun.file(join(out, file)).json()) as {
        status: number;
        pieces: { text: string }[];
      },
    );
  const failed = answers.filter((a) => a.status !== 200);
  console.log(
    `\nClaude answered ${answers.length - failed.length} of ${answers.length} calls`,
  );
  if (!answers.length) return 'Claude was never asked';
  if (failed.length * 2 > answers.length)
    return `Claude refused most calls: ${failed[0]!.pieces
      .map((p) => p.text)
      .join('')
      .slice(0, 300)}`;
}

/** Each rule against its own bug. 1: a rule missed its bug. */
async function plantBugs() {
  const rules = options.rule ? [options.rule] : names;
  console.log('Planting each rule’s bug in a container of its own…');
  const queue = [...rules];
  const missed: string[] = [];
  const work = async () => {
    for (let rule = queue.shift(); rule; rule = queue.shift()) {
      const dir = join(out, rule);
      const summary = await contain({ ...job, rule, bug: true }, dir);
      const { says } = bugs[rule as keyof typeof bugs] as Bug;
      const found = summary.broken?.[rule];
      const caught = says
        ? Object.entries(found?.cases ?? {}).find(([text]) =>
            text.includes(says),
          )?.[1]
        : found;
      if (caught && !summary.failed)
        console.log(
          `✓ ${rule} caught it after ${caught.seconds}s: ${bugs[rule as keyof typeof bugs].does}\n    ${shot(dir, caught.screenshot)}`,
        );
      else {
        missed.push(rule);
        console.log(`✗ ${rule} missed it`);
        report(summary, dir);
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  console.log(
    missed.length
      ? `\n${missed.length} of ${rules.length} rules missed their bug: ${missed.join(', ')}`
      : `\n${rules.length} of ${rules.length} rules caught their bug`,
  );
  return missed.length ? 1 : 0;
}

function shot(dir: string, screenshot: string | undefined) {
  return screenshot ? join(dir, screenshot) : 'no screenshot';
}

function counts(of: Record<string, number>) {
  return Object.entries(of)
    .sort(([, a], [, b]) => b - a)
    .map(([name, n]) => `${name} ${n}`)
    .join(', ');
}

/** Prints a run, and returns whether it can't be trusted. */
function report(s: Summary, dir: string) {
  const problems = [
    ...(s.failed ? [s.failed] : []),
    ...(s.missing ?? []).map(
      (name) => `${name} never ran, so rules about it proved nothing`,
    ),
  ];
  const lines = problems.map((p) => `!! Don't trust this run: ${p}`);
  if (s.states) {
    const broken = Object.entries(s.broken);
    if (broken.length || !problems.length)
      lines.push(broken.length ? 'Rules broken:' : 'No rule broke');
    for (const [rule, b] of broken) {
      lines.push(
        `✗ ${rule} after ${b.seconds}s on ${b.screen}, in ${b.states} of ${s.states} states`,
        ...Object.entries(b.saw).map(
          ([cell, value]) => `    ${cell} = ${value}`,
        ),
        ...(Object.keys(b.saw).length ? [] : ['    Its deadline passed']),
        `    ${shot(dir, b.screenshot)}`,
        ...Object.entries(b.cases).map(
          ([text, c]) => `  - ${text}\n      ${shot(dir, c.screenshot)}`,
        ),
      );
    }
    for (const [finding, n] of Object.entries(s.findings))
      lines.push(`Known, seen ${n}×: ${finding}`);
    lines.push(
      `Actions: ${counts(s.actions)}`,
      `Screens: ${counts(s.screens)}`,
      `Model calls: ${s.modelCalls} of ${maxCalls}${s.modelCalls >= Number(maxCalls) ? ', so later runs failed on purpose' : ''}`,
      `Look through it: bun run --cwd packages/bombadil inspect ${relative(join(import.meta.dir, '..'), join(dir, 'trace.bin'))}`,
    );
  }
  lines.push(`Files: ${dir}`);
  console.log(`\n${lines.join('\n')}`);
  return problems.length > 0;
}
