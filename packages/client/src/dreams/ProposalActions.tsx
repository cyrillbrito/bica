import { Show } from 'solid-js';

import { Button } from '@bica/ui/button/Button';
import { CheckIcon, CloseIcon } from '@bica/ui/icons/icons';
import type { DreamProposal } from '@bica/shared/protocol';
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
  // A pending promise keeps the button busy, so this needs no busy state.
  const run = async (kind: 'apply' | 'dismiss') => {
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
    }
  };
  return (
    <div class="flex shrink-0 items-center gap-1">
      <Button
        variant="ghost"
        size="small"
        icon={CloseIcon}
        onClick={() => run('dismiss')}
      >
        Dismiss
      </Button>
      <Show when={props.p.status === 'pending'}>
        <Button
          variant="secondary"
          size="small"
          icon={CheckIcon}
          onClick={() => run('apply')}
        >
          Apply
        </Button>
      </Show>
    </div>
  );
}
