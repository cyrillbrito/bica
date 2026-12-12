import type { WorkspaceItem } from '@bica/shared/protocol';
import { Button } from '@bica/ui/button/Button';
import { PinIcon } from '@bica/ui/icons/icons';
import { itemKey, pin, unpin, usePinsWhenReady } from './pins';

/** Pins the open file, diff, or commit to the sidebar, or unpins it. */
export default function PinButton(props: { item: WorkspaceItem }) {
  const pins = usePinsWhenReady();
  const pinned = () =>
    (pins() ?? []).some((p) => itemKey(p) === itemKey(props.item));
  return (
    <Button
      square
      variant="ghost"
      size="compact"
      class="aria-pressed:bg-active aria-pressed:text-fg"
      title={pinned() ? 'Unpin from the sidebar' : 'Pin to the sidebar'}
      aria-pressed={pinned() ? 'true' : 'false'}
      onClick={() => void (pinned() ? unpin(props.item) : pin(props.item))}
    >
      <PinIcon />
    </Button>
  );
}
