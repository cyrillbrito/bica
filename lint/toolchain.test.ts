// Keeps lint and format on Bun's own tools (docs/dependencies.md).
import { $, semver } from 'bun';
import { expect, test } from 'bun:test';
import { basename, join } from 'node:path';

const root = join(import.meta.dir, '..');
const files = (
  await $`git ls-files --cached --others --exclude-standard`.cwd(root).text()
)
  .trim()
  .split('\n');

// eslint-plugin-solid stays: bun lint loads it as a plugin.
const RETIRED = /^(?:oxlint|oxlint-tsgolint|oxfmt|eslint|prettier)$|^@oxlint\//;
const RETIRED_COMMAND = /(?:^|[\s;&|])(?:oxlint|oxfmt|eslint|prettier)(?=$|\s)/;
const CONFIG =
  /^(?:\.?oxlintrc.*|oxlint\.config\..*|\.oxfmtrc.*|oxfmt\.config\..*|\.prettierrc.*|prettier\.config\..*|eslint\.config\..*|\.eslintrc.*)$/;

function read(file: string) {
  return Bun.file(join(root, file)).text();
}

const manifests = await Promise.all(
  files
    .filter((file) => basename(file) === 'package.json')
    .map(async (file) => JSON.parse(await read(file))),
);
const workflows = await Promise.all(
  files
    .filter((file) => file.startsWith('.github/workflows/'))
    .map(async (file) => Bun.YAML.parse(await read(file)) as Workflow),
);
type Workflow = {
  jobs: Record<
    string,
    { steps?: { uses?: string; run?: string; with?: Record<string, string> }[] }
  >;
};
const steps = workflows.flatMap((flow) =>
  Object.values(flow.jobs).flatMap((job) => job.steps ?? []),
);
const commands = [
  ...manifests.flatMap((manifest) => Object.values(manifest.scripts ?? {})),
  ...steps.flatMap((step) => step.run ?? []),
].map(String);

test('no package or command brings back a retired linter or formatter', () => {
  const packages = manifests.flatMap((manifest) =>
    Object.keys({ ...manifest.dependencies, ...manifest.devDependencies }),
  );
  expect(packages.filter((name) => RETIRED.test(name))).toEqual([]);
  expect(commands.filter((command) => RETIRED_COMMAND.test(command))).toEqual(
    [],
  );
});

test('bun lint caps its threads, so CI runners keep their memory', () => {
  const calls = commands.filter((command) => command.includes('bun lint'));
  expect(calls.filter((call) => !/--threads=\d/.test(call))).toEqual([]);
});

test('lint and format have one config each, at the root', () => {
  // A root config stops Bun from looking above the repo.
  const configs = files.filter((file) => CONFIG.test(basename(file)));
  expect(configs.sort()).toEqual(['.oxfmtrc.json', 'oxlint.config.ts']);
});

test('CI and the Bombadil image pin one exact Bun that engines allows', async () => {
  const pins = steps
    .filter((step) => step.uses?.startsWith('oven-sh/setup-bun@'))
    .map((step) => step.with?.['bun-version'] ?? '');
  const [, image = ''] =
    /^FROM oven\/bun:([\d.]+)/m.exec(
      await read('packages/bombadil/Dockerfile'),
    ) ?? [];
  pins.push(image);
  const [pin = ''] = pins;
  expect(new Set(pins)).toEqual(new Set([pin]));
  expect(pin).toMatch(/^\d+\.\d+\.\d+$/);
  expect(
    semver.satisfies(pin, JSON.parse(await read('package.json')).engines.bun),
  ).toBe(true);
});
