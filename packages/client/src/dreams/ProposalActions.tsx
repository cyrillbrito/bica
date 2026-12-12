import { Show, createSignal } from 'solid-js';

import { Button } from '@bica/ui/button/Button';
import type { DreamProposal } from '@bica/shared/protocol';
import { CheckIcon, CloseIcon } from '@bica/ui/icons/icons';
import { toast } from '@bica/ui/toast/Toast';
import { applyProposal, dismissProposal, placeWords } from './dreams';

/**
 * Apply and Dismiss for one proposal. A conflicting one can only be
 * dismissed. `done` runs once it's decided, such as leaving its page.
 */
export default function ProposalActions(props: {
  p: DreamProposal;
  done?: () => void;
}) {
  const [busy, setBusy] = createSignal<'apply' | 'dismiss' | null>(null, {
    name: 'proposalBusy',
  });
  const run = async (kind: 'apply' | 'dismiss') => {
    if (busy()) return;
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
    } finally {
      setBusy(null);
    }
  };
  return (
    <div class="flex shrink-0 items-center gap-1">
      <Button
        size="small"
        variant="ghost"
        class="px-2"
        loading={busy() === 'dismiss'}
        onClick={() => run('dismiss')}
      >
        <CloseIcon />
        Dismiss
      </Button>
      <Show when={props.p.status === 'pending'}>
        <Button
          size="small"
          variant="secondary"
          class="px-2"
          loading={busy() === 'apply'}
          onClick={() => run('apply')}
        >
          <CheckIcon />
          Apply
        </Button>
      </Show>
    </div>
  );
}
