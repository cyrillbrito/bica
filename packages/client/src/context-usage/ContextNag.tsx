import { Show, createSignal } from 'solid-js';

import type { ContextUsage } from '@bica/shared/context-usage';
import { PRUNE_HINT } from '@bica/shared/prune';
import { Button } from '@bica/ui/button/Button';
import { CloseIcon, ColdIcon, PruneIcon } from '@bica/ui/icons/icons';
import { Strip } from '@bica/ui/strip/Strip';
import { toast } from '@bica/ui/toast/Toast';
import { formatTokens } from '../ui/format';
import { cacheExpired, pruneSession, pruneUnavailable } from './context-usage';

// Below this, pruning saves too little to offer on its own.
const WORTH_IT = 5_000;

// Per session, the request whose expired cache was dismissed: the next one to
// expire shows again.
const [dismissed, setDismissed] = createSignal<Record<string, number>>(
  {},
  { name: 'nagDismissed' },
);

/** Above the composer: offers Prune once the cache has expired. */
export default function ContextNag(props: { id: string; usage: ContextUsage }) {
  const shown = () =>
    cacheExpired(props.usage) &&
    props.usage.prunable >= WORTH_IT &&
    !pruneUnavailable(props.id, props.usage) &&
    dismissed()[props.id] !== props.usage.cache?.at;
  return (
    <Show when={shown()}>
      <Strip
        icon={<ColdIcon />}
        label={`Cache expired. Pruning saves ${formatTokens(props.usage.prunable)}`}
        action={
          <span class="flex shrink-0 items-center gap-1">
            <Button
              size="xs"
              variant="secondary"
              title={PRUNE_HINT}
              onClick={() =>
                void pruneSession(props.id).catch((e) => toast.error(e))
              }
            >
              <PruneIcon />
              Prune
            </Button>
            <Button
              square
              variant="ghost"
              size="xs"
              title="Not now"
              onClick={() =>
                setDismissed((d) => ({
                  ...d,
                  [props.id]: props.usage.cache!.at,
                }))
              }
            >
              <CloseIcon />
            </Button>
          </span>
        }
      />
    </Show>
  );
}
