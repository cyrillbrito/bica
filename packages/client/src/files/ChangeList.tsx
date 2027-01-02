import { createMemo, createSignal, Show, untrack } from 'solid-js';

import type { GitChange } from '@bica/shared/protocol';
import FileTree, { type TreeStatus } from './FileTree';
import { Button } from '@bica/ui/button/Button';
import type { MenuEntry } from '@bica/ui/context-menu/ContextMenu';
import { stored } from '../ui/stored';

export const TREE_STATUS: Record<GitChange['status'], TreeStatus> = {
  M: 'modified',
  A: 'added',
  D: 'deleted',
  R: 'renamed',
  U: 'untracked',
  '!': 'modified',
};

// Tree or flat list, per device, for every changes list at once.
const [asList, setAsList] = stored('changesAsList', false);
export { asList };
export function toggleAsList() {
  setAsList(!asList());
}

// The list is as tall as its rows, so all of them are drawn, and tens of
// thousands would freeze the page.
const PAGE = 1000;

export default function ChangeList(props: {
  changes: GitChange[];
  open?: string;
  onOpen: (change: GitChange) => void;
  menu: (changes: GitChange[]) => MenuEntry[];
}) {
  const byPath = createMemo(
    () => new Map(props.changes.map((c) => [c.path, c])),
  );
  const [limit, setLimit] = createSignal(PAGE, { name: 'changesShown' });
  // Git lists new files last, so the ones left out are mostly those.
  const shown = createMemo(() => props.changes.slice(0, limit()), {
    name: 'shownChanges',
  });
  const pick = (paths: string[]) => paths.flatMap((p) => byPath().get(p) ?? []);
  return (
    <>
      <FileTree
        fit
        flat={asList()}
        paths={shown().map((c) => c.path)}
        all={props.changes.map((c) => c.path)}
        status={shown().map((c) => ({
          path: c.path,
          status: TREE_STATUS[c.status],
        }))}
        selected={props.open}
        onOpen={(path) => {
          const c = byPath().get(path);
          if (c) props.onOpen(c);
        }}
        menu={(paths) => props.menu(pick(paths))}
        decoration={(path) => {
          // Called by the tree per row; it redraws when `paths` or `status` change.
          const c = untrack(byPath).get(path);
          if (!c?.added && !c?.removed) return null;
          // Grey per row, like the sidebar's times: the section's totals and
          // the diff carry the color.
          const parts = [
            c.added && {
              text: `+${c.added.toLocaleString()}`,
              color: 'var(--color-muted)',
            },
            c.removed && {
              text: `−${c.removed.toLocaleString()}`,
              color: 'var(--color-muted)',
            },
          ].filter((p) => !!p);
          return {
            text: parts.map((p) => p.text).join('\u00a0'),
            parts: parts.flatMap((p, i) => (i ? [{ text: '\u00a0' }, p] : [p])),
          };
        }}
      />
      <Show when={props.changes.length > shown().length}>
        <p class="flex items-center gap-2 px-3.5 py-2 text-meta text-muted">
          <span class="flex-1">
            Showing {shown().length.toLocaleString()} of{' '}
            {props.changes.length.toLocaleString()} files
          </span>
          <Button
            variant="secondary"
            size="xs"
            onClick={() => setLimit((n) => n + PAGE)}
          >
            Show more
          </Button>
        </p>
      </Show>
    </>
  );
}
