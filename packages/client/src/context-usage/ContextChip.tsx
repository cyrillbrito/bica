import { Show } from 'solid-js';

import type { ProjectedView } from '@bica/shared/projection';
import type { ContextUsage } from '@bica/shared/context-usage';
import { PRUNE_HINT } from '@bica/shared/prune';
import { formatCost, formatTokens } from '../ui/format';
import { toast } from '@bica/ui/toast/Toast';
import {
  cacheExpired,
  pruneSession,
  compactSession,
  isCompacting,
  isPruning,
  pruneUnavailable,
  compactUnavailable,
} from './context-usage';
import { RollingNumber } from '@bica/ui/rolling-number/RollingNumber';
import { openContextMenu } from '@bica/ui/context-menu/ContextMenu';
import { buttonClass } from '@bica/ui/button/Button';
import { PruneIcon, ColdIcon, CompactIcon } from '@bica/ui/icons/icons';

const COMPACT_HINT =
  'A model summarizes the older part of the session, so the next prompt sends far less. The transcript keeps everything.';

/** Under the composer: how full the context is, with Compact and Prune. */
export default function ContextChip(props: {
  id: string;
  view: ProjectedView;
  usage: ContextUsage;
}) {
  const usage = () => props.usage;
  const share = () => (usage().window ? usage().used / usage().window! : 0);
  const size = () =>
    usage().window
      ? `${formatTokens(usage().used)} of ${formatTokens(usage().window!)} tokens (${Math.round(share() * 100)}%)`
      : `${formatTokens(usage().used)} tokens`;
  const spent = () =>
    Object.values(props.view.docs['pi.usage']?.models ?? {}).reduce(
      (n, m) => n + m.cost.total,
      0,
    );

  const menu = (e: MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    openContextMenu(r.right - 200, r.bottom + 4, [
      // Two quiet lines to read: a disabled item shows its reason below it.
      {
        label: size(),
        disabled: `${formatCost(spent())} at API prices`,
        onSelect: () => {},
      },
      'separator',
      {
        label: isCompacting(props.id, usage()) ? 'Compacting…' : 'Compact',
        hint: COMPACT_HINT,
        icon: <CompactIcon />,
        disabled: compactUnavailable(props.id, usage()),
        onSelect: () =>
          void compactSession(props.id).catch((e) => toast.error(e)),
      },
      {
        label: isPruning(props.id) ? 'Pruning…' : 'Prune',
        hint: PRUNE_HINT,
        icon: <PruneIcon />,
        disabled: pruneUnavailable(props.id, usage()),
        onSelect: () =>
          void pruneSession(props.id).catch((e) => toast.error(e)),
      },
    ]);
  };

  return (
    <button
      type="button"
      class={[
        buttonClass({ plain: true, size: 'compact', variant: 'ghost' }),
        'tabular-nums',
        // Important: the ghost button's own text-muted sorts after these and
        // would win.
        share() >= 0.9 ? 'text-danger!' : share() >= 0.7 && 'text-warn-ink!',
      ]}
      title={`Context: ${size()}`}
      aria-haspopup="menu"
      onClick={menu}
    >
      <Ring share={share()} />
      <RollingNumber value={usage().used} format={formatTokens} />
      <Show when={cacheExpired(usage())}>
        <span
          class="text-muted"
          title="Prompt cache expired: the next prompt pays full price for the whole context."
        >
          <ColdIcon />
        </span>
      </Show>
    </button>
  );
}

function Ring(props: { share: number }) {
  const C = 2 * Math.PI * 6;
  return (
    <svg
      class="size-4 shrink-0 -rotate-90"
      viewBox="0 0 16 16"
      aria-hidden="true"
    >
      <circle
        cx="8"
        cy="8"
        r="6"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        opacity="0.2"
      />
      <circle
        cx="8"
        cy="8"
        r="6"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-dasharray={`${Math.min(1, props.share) * C} ${C}`}
      />
    </svg>
  );
}
