import type { JSX } from '@solidjs/web';
import type { Toaster as Queue } from '@ui-sdk/core/toast';
import { onSettled } from 'solid-js';

import {
  createToaster,
  Toaster,
  type ToastPosition,
} from '@bica/ui/toast/Toast';

// Each story has its own queue, filled once it's on screen, and the toasts
// stay until dismissed so the screenshot catches them.
function story(
  fill: (toaster: Queue<JSX.Element>) => void,
  position?: ToastPosition,
) {
  const toaster = createToaster({ duration: Infinity });
  onSettled(() => {
    fill(toaster);
    return () => toaster.dismiss();
  });
  return (
    <>
      <span class="text-body-regular text-muted">Toasts</span>
      <Toaster toaster={toaster} position={position} limit={4} />
    </>
  );
}

function four(toaster: Queue<JSX.Element>) {
  toaster('Session archived', {
    description: 'Bring it back from the archive.',
    action: { label: 'Undo' },
  });
  toaster.success('Pull request merged');
  toaster.info('A new version is ready', {
    description: 'Restart Bica to update.',
  });
  toaster.error("Couldn't reach the server", {
    description: 'Check the connection and try again.',
  });
}

export function States() {
  return story(four);
}

/** Ours only: the same stack at the top. */
export function Top() {
  return story(four, 'top-center');
}

/** Ours only: BoardUI has no loading toast, and UI SDK's cancel button. */
export function Loading() {
  return story((toaster) => {
    toaster.loading('Pushing to origin…');
    toaster.warning('Context is almost full', {
      description: 'Compact the session or start a new one.',
      cancel: { label: 'Later' },
      action: { label: 'Compact' },
    });
  });
}

/** A timed toast, with its countdown along the bottom. */
export function Countdown() {
  return story((toaster) => {
    toaster.success('Changes saved', { duration: 60_000 });
  });
}
