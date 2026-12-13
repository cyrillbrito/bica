import { useNavigate } from '@solidjs/router';
import { createMemo, createSignal } from 'solid-js';

import type { SessionSummary } from '@bica/shared/protocol';
import { isBusy } from '@bica/shared/status';
import type { MenuEntry } from '@bica/ui/context-menu/ContextMenu';
import { ArchiveIcon, CloseIcon, RestoreIcon } from '@bica/ui/icons/icons';
import { paths } from '../../router';
import { setArchived } from '../../sessions/sessions';

function count(n: number) {
  return `${n} session${n === 1 ? '' : 's'}`;
}

/**
 * Sessions picked with ⌘ or shift click, to archive or unarchive many at
 * once. A shift range runs over the rows as drawn, so folded projects add
 * nothing, and never mixes open and archived rows. Rows mark themselves with
 * `data-session-row` and `data-archived` for it.
 */
export function createSelection(props: {
  sessions: () => SessionSummary[];
  isOpen: (s: SessionSummary) => boolean;
}) {
  const navigate = useNavigate();
  const [ids, setIds] = createSignal<string[]>([], {
    name: 'selectedSessions',
  });
  // Sessions gone from the list drop out on their own.
  const selected = createMemo(
    () => props.sessions().filter((s) => ids().includes(s.id)),
    { name: 'selectedSessionSummaries' },
  );
  // A bot's own session is replaced, never archived.
  const open = () => selected().filter((s) => !s.archivedAt && !s.bot);
  // Hidden but still spending tokens would be a surprise, as with one.
  const toArchive = () => open().filter((s) => !isBusy(s.status));
  const toUnarchive = () => selected().filter((s) => s.archivedAt);
  const isSelected = (id: string) => ids().includes(id);
  const clear = () => setIds([]);
  // Where a shift range starts: the last row clicked without shift.
  let anchor: string | undefined;

  const rowsAround = (row: Element, archived: boolean) =>
    [
      ...(row
        .closest('nav')
        ?.querySelectorAll<HTMLElement>(
          `[data-session-row][data-archived="${archived}"]`,
        ) ?? []),
    ].map((el) => el.dataset.sessionRow!);

  /** Picks on a ⌘ or shift click and says so; a plain click clears. */
  const click = (e: MouseEvent, s: SessionSummary): boolean => {
    const archived = !!s.archivedAt;
    if (e.metaKey || e.ctrlKey) {
      e.preventDefault();
      // The open session counts as picked when the first ⌘ click starts a selection.
      const current = props
        .sessions()
        .find((o) => props.isOpen(o) && !!o.archivedAt === archived);
      setIds((ids) => {
        const base =
          !ids.length && current && current.id !== s.id ? [current.id] : ids;
        return base.includes(s.id)
          ? base.filter((id) => id !== s.id)
          : [...base, s.id];
      });
      anchor = s.id;
      return true;
    }
    if (e.shiftKey) {
      e.preventDefault();
      const order = rowsAround(e.currentTarget as Element, archived);
      const current = props.sessions().find(props.isOpen)?.id;
      const from = order.indexOf(anchor ?? current ?? s.id);
      const to = order.indexOf(s.id);
      if (from < 0) {
        setIds([s.id]);
        anchor = s.id;
      } else setIds(order.slice(Math.min(from, to), Math.max(from, to) + 1));
      return true;
    }
    clear();
    anchor = s.id;
    return false;
  };

  const archive = async () => {
    const list = toArchive();
    const skipped = open().length - list.length;
    clear();
    if (list.some(props.isOpen)) navigate(paths());
    await setArchived(
      list,
      true,
      skipped ? `Skipped ${count(skipped)} still running` : undefined,
    );
  };

  const unarchive = async () => {
    const list = toUnarchive();
    clear();
    await setArchived(list, false);
  };

  // Right click on one of several picked rows acts on all of them.
  const menuFor = (s: SessionSummary): MenuEntry[] | undefined => {
    if (selected().length < 2 || !isSelected(s.id)) return undefined;
    return [
      ...(open().length
        ? ([
            {
              label: `Archive ${count(toArchive().length || open().length)}`,
              icon: <ArchiveIcon />,
              disabled: !toArchive().length && 'All still running',
              onSelect: () => void archive(),
            },
          ] satisfies MenuEntry[])
        : []),
      ...(toUnarchive().length
        ? ([
            {
              label: `Unarchive ${count(toUnarchive().length)}`,
              icon: <RestoreIcon />,
              onSelect: () => void unarchive(),
            },
          ] satisfies MenuEntry[])
        : []),
      'separator',
      { label: 'Clear selection', icon: <CloseIcon />, onSelect: clear },
    ];
  };

  return {
    ids,
    selected,
    canArchive: () => toArchive().length > 0,
    canUnarchive: () => toUnarchive().length > 0,
    isSelected,
    clear,
    click,
    archive,
    unarchive,
    menuFor,
  };
}
