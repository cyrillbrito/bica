import { existsSync } from 'node:fs';

import type { WorkspaceItem } from '@bica/shared/protocol';
import { itemKey } from '@bica/shared/pins';
import { live } from '../live';
import { jsonFile } from '../storage';

// On the server, so the Mac and the phone list the same pins.
const file = jsonFile<WorkspaceItem[]>('pins.json', { initial: () => [] });

// A removed worktree's pins drop out here and on the next save.
function current() {
  return file.read().filter((p) => existsSync(p.cwd));
}

const pins = live(async () => current());
export const watchPins = pins.watch;

export async function addPin(item: WorkspaceItem) {
  const key = itemKey(item);
  const list = current();
  await file.write(
    list.some((p) => itemKey(p) === key)
      ? list.map((p) => (itemKey(p) === key ? item : p))
      : [...list, item],
  );
  await pins.refresh();
}

export async function removePin(item: WorkspaceItem) {
  const key = itemKey(item);
  await file.write(current().filter((p) => itemKey(p) !== key));
  await pins.refresh();
}
