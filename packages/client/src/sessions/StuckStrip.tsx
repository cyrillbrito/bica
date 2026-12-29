import { createSignal } from 'solid-js';

import { Button } from '@bica/ui/button/Button';
import { AlertIcon } from '@bica/ui/icons/icons';
import { Strip } from '@bica/ui/strip/Strip';
import { toast } from '@bica/ui/toast/Toast';

/**
 * On the composer's tray of a session whose work Pi Durable won't run because
 * its code is gone (docs/sessions.md). Such a session reads as failed, not
 * running, so the composer has no Stop and this one ends the work.
 */
export default function StuckStrip(props: { onStop: () => Promise<unknown> }) {
  const [stopping, setStopping] = createSignal(false, {
    name: 'stuckStopping',
  });
  const stop = () => {
    setStopping(true);
    props
      .onStop()
      .catch(toast.error)
      .finally(() => setStopping(false));
  };
  return (
    <Strip
      tone="danger"
      icon={<AlertIcon />}
      label="Stuck: an update removed its code"
      action={
        <Button
          size="xs"
          variant="secondary"
          loading={stopping()}
          onClick={stop}
        >
          Stop
        </Button>
      }
    />
  );
}
