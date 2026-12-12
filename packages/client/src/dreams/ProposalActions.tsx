import { Show, createSignal } from 'solid-js';

import type { DreamProposal } from '@bica/shared/protocol';
import { Button } from '../ui/Button';
import { CheckIcon, CloseIcon } from '../ui/icons';
import { toast } from '../ui/Toast';
import { applyProposal, dismissProposal, placeWords } from './dreams';

/**
 * Apply and Dismiss for one proposal. A conflicting one can only be
 * dismissed. `done` runs once it's decided, such as leaving its page.
 */
export default function ProposalActions(props: {
  p: DreamProposal;
  done?: () => void;
}) {
  const [busy, setBusy] = createSignal<'apply' | 'dismiss' | undefined>(
    undefined,
    {
      name: 'proposalBusy',
    },
  );
  const run = async (kind: 'apply' | 'dismiss') => {
    setBusy(kind);
    try {
      if (kind === 'apply') {
        await applyProposal(props.p.id);
        toast.success({
          title: 'Applied',
          description: props.p.base
            ? `Committed on ${props.p.base}: ${props.p.message}`
            : `Changed ~/.bica: ${props.p.message}`,
        });
      } else await dismissProposal(props.p.id);
      props.done?.();
    } catch (error) {
      toast.error({
        title: `Couldn't ${kind === 'apply' ? `apply to ${placeWords(props.p)}` : 'dismiss'}`,
        description: error instanceof Error ? error.message : String(error),
      });
      setBusy(undefined);
    }
  };
  return (
    <div class="flex shrink-0 items-center gap-1">
      <Button
        variant="ghost"
        size="md"
        loading={busy() === 'dismiss'}
        onClick={() => void run('dismiss')}
      >
        <CloseIcon />
        Dismiss
      </Button>
      <Show when={props.p.status === 'pending'}>
        <Button
          variant="soft"
          size="md"
          loading={busy() === 'apply'}
          onClick={() => void run('apply')}
        >
          <CheckIcon />
          Apply
        </Button>
      </Show>
    </div>
  );
}
