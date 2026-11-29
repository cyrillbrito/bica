// `bun run compare <slug>`: one story against BoardUI's twin, printed in
// full, through the parity suite (tests/parity.test.ts), so it needs no
// server running. Every difference shows, accepted or not.
//
//   bun run compare <slug> [--theme light|dark|both] [--phone] [--all]
//                  [--hover part:i] [--press part:i] [--tab N]
const args = process.argv.slice(2);
const slug = args[0];
if (!slug || slug.startsWith('--')) {
  console.log(
    'usage: bun run compare <slug> [--theme light|dark|both] [--phone] [--all] [--hover part:i] [--press part:i] [--tab N]',
  );
  process.exit(1);
}
function flag(name: string) {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? '' : (args[i + 1] ?? '');
}
function has(name: string) {
  return args.includes(`--${name}`) ? '1' : '';
}

const run = Bun.spawn(
  ['bunx', 'vitest', 'run', '--project', 'parity', '--reporter', 'dot'],
  {
    cwd: `${import.meta.dir}/..`,
    stdio: ['inherit', 'inherit', 'inherit'],
    env: {
      ...process.env,
      COMPARE_SLUG: slug,
      COMPARE_THEME: flag('theme'),
      COMPARE_PHONE: has('phone'),
      COMPARE_ALL: has('all'),
      COMPARE_HOVER: flag('hover'),
      COMPARE_PRESS: flag('press'),
      COMPARE_TAB: flag('tab'),
    },
  },
);
process.exit(await run.exited);
