import { createSignal } from 'solid-js';

import { pageKey } from '@bica/shared/pins';
import type { PinnablePage } from '@bica/shared/protocol';
import type { MenuEntry } from '@bica/ui/context-menu/ContextMenu';
import {
  ArtifactIcon,
  CommitIcon,
  DiffIcon,
  FilesIcon,
  PinIcon,
  UnpinIcon,
  type Icon,
} from '@bica/ui/icons/icons';
import { toast } from '@bica/ui/toast/Toast';
import { artifactHref } from '../artifacts/artifacts';
import { fileHref, workspaceHref } from '../files/files';
import { commitHref } from '../git/git';
import { request, useTopicWhenReady } from '../socket/socket';
import { stored } from '../ui/stored';

// Pages kept in the sidebar (docs/layout.md#pins-and-the-preview). A page
// becomes pinnable with a `PinnablePage` kind in the protocol, its key in
// packages/shared/src/pins.ts, its look in `faceOf`, and a PinButton in its
// header, which also makes it the preview.

/** How a page shows in lists, and where it opens. */
export function faceOf(p: PinnablePage): {
  href: string;
  icon: Icon;
  label: string;
  // Its full name, as a tooltip.
  detail: string;
  copy: { label: string; text: string };
} {
  switch (p.kind) {
    case 'file':
      return {
        href: workspaceHref(p, { path: p.path, view: p.view }),
        icon: p.view === 'file' ? FilesIcon : DiffIcon,
        label: baseName(p.path),
        detail: p.path,
        copy: { label: 'Copy path', text: p.path },
      };
    case 'commit': {
      const short = p.hash.slice(0, 7);
      return {
        href: commitHref(p, { hash: p.hash, repo: p.repo, path: p.path }),
        icon: CommitIcon,
        label: p.title || short,
        detail: [short, p.title].filter(Boolean).join(' '),
        copy: { label: 'Copy hash', text: p.hash },
      };
    }
    case 'artifact':
      return {
        href: artifactHref(p.name),
        icon: ArtifactIcon,
        label: p.title || p.name,
        detail: p.title || p.name,
        copy: { label: 'Copy name', text: p.name },
      };
    case 'outside':
      return {
        href: fileHref(p.path),
        icon: FilesIcon,
        label: baseName(p.path),
        detail: p.path,
        copy: { label: 'Copy path', text: p.path },
      };
  }
}

function baseName(path: string) {
  return path.slice(path.lastIndexOf('/') + 1);
}

function samePage(a: PinnablePage | null | undefined, b: PinnablePage) {
  return !!a && pageKey(a) === pageKey(b);
}

// The pinnable page on screen, which its PinButton reports.
const [openPage, setOpenPage] = createSignal<PinnablePage | undefined>(
  undefined,
  { name: 'openPinnablePage' },
);
export { openPage, setOpenPage };

export function isOpenPage(p: PinnablePage) {
  return samePage(openPage(), p);
}

// The last unpinned page opened. Per device, unlike pins: it's what you were
// looking at here.
const [lastPage, setLastPage] = stored<PinnablePage | null>('preview', null);
export { setLastPage };

export function closePreview() {
  setLastPage(null);
}

/** Reactive: the pinned pages, in the order they were pinned, and the preview. */
export function usePins() {
  const pins = useTopicWhenReady('pins', () => ({}));
  const isPinned = (p: PinnablePage) =>
    (pins() ?? []).some((x) => samePage(x, p));
  const toggle = (p: PinnablePage) => (isPinned(p) ? unpin(p) : pin(p));
  return {
    list: () => pins() ?? [],
    // False until they land, when nothing is known to be unpinned yet.
    ready: () => !!pins(),
    isPinned,
    /** The page on screen, else the last one that was, unless it's pinned. */
    preview: () => {
      const p = lastPage();
      return pins() && p && !isPinned(p) ? p : undefined;
    },
    toggle,
    menuItem: (p: PinnablePage): MenuEntry =>
      isPinned(p)
        ? {
            label: 'Unpin from the sidebar',
            icon: <UnpinIcon />,
            onSelect: () => void unpin(p),
          }
        : {
            label: 'Pin to the sidebar',
            icon: <PinIcon />,
            onSelect: () => void pin(p),
          },
  };
}

export function pin(page: PinnablePage) {
  return request('pin.add', page).catch((e: unknown) => toast.error(e));
}

export function unpin(page: PinnablePage) {
  // Or it would come back as the preview.
  if (samePage(lastPage(), page)) closePreview();
  return request('pin.remove', page).catch((e: unknown) => toast.error(e));
}
