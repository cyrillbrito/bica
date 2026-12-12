import { createSignal } from 'solid-js';

import type { WorkspaceItem, WorkspaceRef } from '@bica/shared/protocol';
import { itemKey } from '@bica/shared/pins';
import { toast } from '@bica/ui/toast/Toast';
import { openFromSearch, workspaceHref } from '../files/files';
import { commitFromSearch, commitHref } from '../git/git';
import { request, useTopic, useTopicWhenReady } from '../socket/socket';

export { itemKey };

/** Reactive: the pinned items of every workspace, on the server. */
export function usePins() {
  return useTopic('pins', () => ({}));
}

/** Like `usePins`, but undefined until they land, so nothing waits for them. */
export function usePinsWhenReady() {
  return useTopicWhenReady('pins', () => ({}));
}

/** Where an item opens: its workspace page. */
export function itemHref(i: WorkspaceItem) {
  const ref = { projectId: i.projectId, cwd: i.cwd };
  return i.kind === 'file'
    ? workspaceHref(ref, { path: i.path, view: i.view })
    : commitHref(ref, { hash: i.hash, repo: i.repo, path: i.path });
}

/** The item a workspace page shows, read from its URL. */
export function itemOfPage(
  ref: WorkspaceRef,
  search: string,
): WorkspaceItem | undefined {
  const commit = commitFromSearch(search);
  if (commit) return { ...ref, kind: 'commit', ...commit };
  const open = openFromSearch(search);
  return open && { ...ref, kind: 'file', ...open };
}

// The open commit's subject, once loaded, so its preview row reads as one.
const [opened, setOpened] = createSignal<{ key: string; title: string }>();

export function nameCommit(item: WorkspaceItem, title: string) {
  setOpened({ key: itemKey(item), title });
}

/** The open commit's subject, if it is this item and it has loaded. */
export function commitTitle(item: WorkspaceItem) {
  const o = opened();
  return o?.key === itemKey(item) ? o.title : undefined;
}

export function pin(item: WorkspaceItem) {
  return request('pin.add', item).catch((e: unknown) => toast.error(e));
}

export function unpin(item: WorkspaceItem) {
  return request('pin.remove', item).catch((e: unknown) => toast.error(e));
}
