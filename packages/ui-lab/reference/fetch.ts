// `bun run reference`: downloads BoardUI's free components from its registry
// into boardui/, which git ignores, with every registry item they depend
// on. `globals` brings BoardUI's theme and typography. Add an item here when
// a new component is ported.
import { mkdir, rm } from 'node:fs/promises';
import { dirname } from 'node:path';

const ITEMS = [
  'globals',
  'button',
  'icon-button',
  'close-button',
  'spinner',
  'input',
  'textarea',
  'checkbox',
  'radio',
  'switch',
  'segmented-control',
  'select',
  'tooltip',
  'popover',
  'modal',
  'drawer',
  'toast',
  'notification',
  'progress',
  'divider',
  'chip',
  'kbd',
  'tabs',
  'counter',
];

const root = `${import.meta.dir}/boardui`;
const seen = new Set<string>();

async function get(name: string) {
  if (seen.has(name)) return;
  seen.add(name);
  const response = await fetch(`https://www.boardui.com/r/${name}.json`);
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  const item = await response.json();
  for (const file of item.files) {
    const path = `${root}/${file.target ?? file.path}`;
    await mkdir(dirname(path), { recursive: true });
    await Bun.write(path, file.content);
  }
  for (const dependency of item.registryDependencies ?? [])
    await get(dependency.replace(/^.*\/r\/|\.json$/g, ''));
}

await rm(root, { recursive: true, force: true });
for (const name of ITEMS) await get(name);
console.log(`Fetched ${seen.size} BoardUI items into ${root}`);
