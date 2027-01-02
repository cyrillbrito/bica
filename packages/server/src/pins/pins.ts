import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { pageKey } from '@bica/shared/pins';
import type { Pin, PinnablePage } from '@bica/shared/protocol';
import { listArtifacts } from '../artifacts/artifacts';
import { live } from '../live';
import { inside, open } from '../projects/workspace';
import { jsonFile } from '../storage';
import { onToolRan } from '../tools/tool-ran';

// Pinned pages (docs/layout.md#pins-and-the-preview), on the server so every
// device lists the same ones.
const file = jsonFile<PinnablePage[]>('pins.json', { initial: () => [] });

const PINS_MS = 4000;

// A missing folder's pins don't show, but stay saved: its disk may be
// unplugged, or the folder moved for a moment.
function stands(p: PinnablePage) {
  return !('cwd' in p) || existsSync(p.cwd);
}

async function readPins(): Promise<Pin[]> {
  const list = file.read().filter(stands);
  const artifacts = list.some((p) => p.kind === 'artifact')
    ? await listArtifacts()
    : [];
  return Promise.all(
    list.map(async (p): Promise<Pin> => {
      if (p.kind === 'artifact') {
        const found = artifacts.find((a) => a.name === p.name);
        return found ? { ...p, title: found.title } : { ...p, missing: true };
      }
      if (p.kind === 'commit') return p;
      const path = p.kind === 'file' ? join(p.cwd, p.path) : p.path;
      return (await Bun.file(path).exists()) ? p : { ...p, missing: true };
    }),
  );
}

// Polled while someone looks: files come and go outside Bica too.
const pins = live(readPins, (refresh) => {
  const timer = setInterval(refresh, PINS_MS);
  const off = onToolRan(refresh);
  return () => {
    clearInterval(timer);
    off();
  };
});
export const watchPins = pins.watch;

/** Pins a page at the end, or replaces its pin in place. */
export async function addPin(page: PinnablePage) {
  if ('cwd' in page) await open(page);
  if (page.kind === 'file') inside(page.cwd, page.path);
  const key = pageKey(page);
  await file.update((list) => {
    const at = list.findIndex((p) => pageKey(p) === key);
    list.splice(at < 0 ? list.length : at, 1, page);
  });
  await pins.refresh();
}

export async function removePin(page: PinnablePage) {
  const key = pageKey(page);
  await drop((p) => pageKey(p) === key);
}

/** Drops the pins of a removed project, or of one removed worktree of it. */
export async function removePinsIn(projectId: string, cwd?: string) {
  await drop(
    (p) => 'cwd' in p && p.projectId === projectId && (!cwd || p.cwd === cwd),
  );
}

async function drop(gone: (p: PinnablePage) => boolean) {
  await file.update((list) => {
    const kept = list.filter((p) => !gone(p));
    list.splice(0, list.length, ...kept);
  });
  await pins.refresh();
}
