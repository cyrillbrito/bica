import { mkdir } from 'node:fs/promises';

const binary = Bun.file('../../dist/bica/bica');
if (!(await binary.exists()))
  throw new Error('Run bun run build:bica from the repo root first.');
await mkdir('src-tauri/binaries', { recursive: true });
await Bun.write('src-tauri/binaries/bica', binary);
const result = Bun.spawnSync(['chmod', '+x', 'src-tauri/binaries/bica']);
if (result.exitCode !== 0) throw new Error('Cannot make Bica executable');
