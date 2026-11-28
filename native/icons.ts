// Desktop icons keep the rounded shape and its margin; phone icons fill the square.
import { mkdtemp, rm, cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const run = (args: string[]) => {
  const result = Bun.spawnSync(['bun', 'run', 'tauri', 'icon', ...args], {
    stdout: 'inherit',
    stderr: 'inherit',
  });
  if (result.exitCode !== 0)
    throw new Error(`tauri icon ${args.join(' ')} failed`);
};

const phone = await mkdtemp(join(tmpdir(), 'bica-icons-'));
run(['icon.svg']);
run(['icon-ios.svg', '--ios-color', '#6c4122', '-o', phone]);
for (const dir of ['ios', 'android'])
  await cp(join(phone, dir), join('src-tauri/icons', dir), {
    recursive: true,
    force: true,
  });
await rm(phone, { recursive: true });
// Bica has no Windows build, so its icons would only be dead weight.
for (const file of new Bun.Glob('{Square*,StoreLogo}.png').scanSync(
  'src-tauri/icons',
))
  await rm(join('src-tauri/icons', file));
await rm('src-tauri/icons/icon.ico');
