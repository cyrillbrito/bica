import { createEffect } from 'solid-js';

import type { PinnablePage } from '@bica/shared/protocol';
import { Button } from '@bica/ui/button/Button';
import { PinIcon } from '@bica/ui/icons/icons';
import { setLastPage, setOpenPage, usePins } from './pins';

/**
 * Pins the open page to the sidebar, or unpins it. Being on screen also
 * makes its page the sidebar's preview.
 */
export default function PinButton(props: {
  page: PinnablePage;
  size?: 'compact' | 'small';
}) {
  const pins = usePins();
  const pinned = () => pins.isPinned(props.page);
  createEffect(
    () => props.page,
    (page) => {
      setOpenPage(page);
      return () => setOpenPage((open) => (open === page ? undefined : open));
    },
    { name: 'openPinnablePage' },
  );
  createEffect(
    () => (pins.ready() && !pinned() ? props.page : undefined),
    (page) => {
      if (page) setLastPage(page);
    },
    { name: 'rememberPreview' },
  );
  return (
    <Button
      square
      variant="ghost"
      size={props.size ?? 'compact'}
      class="aria-pressed:bg-active aria-pressed:text-fg"
      title={pinned() ? 'Unpin from the sidebar' : 'Pin to the sidebar'}
      aria-pressed={pinned() ? 'true' : 'false'}
      onClick={() => void pins.toggle(props.page)}
    >
      <PinIcon />
    </Button>
  );
}
