import { onSettled } from 'solid-js';

import { Toaster, toast } from '@bica/ui/toast/Toast';

// Toasts share one queue, so each story fills it once it's on screen and
// empties it when it leaves. They stay until dismissed, so the screenshot
// catches them.
function story(fill: () => void) {
  onSettled(() => {
    // toast() flushes, which onSettled doesn't allow, so it waits a tick.
    queueMicrotask(fill);
    return () => toast.dismiss();
  });
  return (
    <>
      <span class="text-body-regular text-muted">Toasts</span>
      <Toaster />
    </>
  );
}

const STAY = { duration: Infinity };

/** BoardUI's four, in Bica's stack: newest in front, the others peeking. */
export function States() {
  return story(() => {
    toast("Couldn't reach the server", {
      ...STAY,
      description: 'Check the connection and try again.',
    });
    toast.info('A new version is ready', {
      ...STAY,
      description: 'Restart Bica to update.',
    });
    toast.success('Pull request merged', STAY);
    toast('Session archived', {
      ...STAY,
      description: 'Bring it back from the archive.',
      action: { label: 'Undo', onClick: () => {} },
    });
  });
}

/** Ours only: one toast, with its action. */
export function Action() {
  return story(() => {
    toast('Session archived', {
      ...STAY,
      description: 'Bring it back from the archive.',
      action: { label: 'Undo', onClick: () => {} },
    });
  });
}

/** Ours only: BoardUI has no loading toast. */
export function Loading() {
  return story(() => {
    toast.loading('Pushing to origin…', STAY);
  });
}
