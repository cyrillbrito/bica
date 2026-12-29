import {
  For,
  Loading,
  Show,
  createMemo,
  createSignal,
  createUniqueId,
} from 'solid-js';

import type { PlanWindow, ProviderUsage } from '@bica/shared/protocol';
import { paths } from '../../router';
import { useTopic } from '../../socket/socket';
import { closeDrawer } from '../../ui/layout';
import { Logo } from '../../ui/Logo';
import { MenuPopover } from '@bica/ui/menu-popover/MenuPopover';
import { Progress } from '@bica/ui/progress/Progress';
import {
  ChevronsUpDownIcon,
  ProviderIcon,
  ServerIcon,
  SettingsIcon,
  type Icon,
} from '@bica/ui/icons/icons';
import { timeUntil } from '@bica/ui/time/time';

function percent(w: PlanWindow) {
  return Math.round(w.utilization * 100);
}

// The account whose limits count: the one the next request takes, if its
// limits are known.
function current(list: ProviderUsage[]) {
  return (
    list.find((u) => u.inUse && u.windows.length) ??
    list.find((u) => u.windows.length)
  );
}

// An account's limit closest to running out.
function tightest(u?: ProviderUsage) {
  return u?.windows.toSorted((a, b) => b.utilization - a.utilization)[0];
}

function tone(w: PlanWindow) {
  return w.limited ? 'danger' : w.utilization >= 0.8 ? 'warn' : 'plain';
}

const RING = { plain: 'text-muted', warn: 'text-warn', danger: 'text-danger' };
const INK = {
  plain: 'text-muted',
  warn: 'text-warn-ink',
  danger: 'text-danger-ink',
};

/** The current account's limits as bars, and a line for each other account. */
function Usage(props: { list: ProviderUsage[]; current: ProviderUsage }) {
  const others = () =>
    props.list.filter((u) => u.windows.length && u.id !== props.current.id);
  return (
    <section
      class="flex flex-col divide-y divide-line border-b border-line"
      aria-label="Plan usage"
    >
      <div class="flex flex-col gap-2.5 p-3">
        <h2 class="truncate text-meta font-medium text-muted">
          {props.current.name}
        </h2>
        <For each={props.current.windows} keyed={(w) => w.key}>
          {(w) => (
            <Progress
              value={percent(w())}
              tone={tone(w())}
              label={
                <>
                  {w().label}
                  <span class="ml-1 truncate text-meta text-muted">
                    {[
                      w().limited && 'at the limit',
                      w().resetsAt && `resets in ${timeUntil(w().resetsAt!)}`,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </>
              }
            />
          )}
        </For>
      </div>
      <Show when={others().length}>
        <ul class="flex flex-col gap-1.5 px-3 py-2.5 text-meta">
          <For each={others()} keyed={(u) => u.id}>
            {(u) => (
              <Show when={tightest(u())}>
                {(w) => (
                  <li class="flex items-center gap-3 text-muted">
                    <span class="min-w-0 flex-1 truncate">{u().name}</span>
                    <span class={['shrink-0 tabular-nums', INK[tone(w())]]}>
                      {percent(w())}%
                    </span>
                  </li>
                )}
              </Show>
            )}
          </For>
        </ul>
      </Show>
    </section>
  );
}

function MenuLink(props: {
  href: string;
  icon: Icon;
  label: string;
  note?: string;
  onClick: () => void;
}) {
  return (
    <a
      href={props.href}
      class="flex h-8 items-center gap-2 rounded-lg px-2 text-ui text-muted transition-colors hover:bg-hover hover:text-fg touch:h-11 [&>svg]:size-4"
      onClick={() => props.onClick()}
    >
      {props.icon({})}
      {props.label}
      <Show when={props.note}>
        <span class="ml-auto min-w-0 truncate pl-2 text-meta">
          {props.note}
        </span>
      </Show>
    </a>
  );
}

// The tightest limit as a ring, toned as the menu's bars are.
function UsageRing(props: { window: PlanWindow }) {
  const C = 2 * Math.PI * 6;
  return (
    <svg
      class={['size-4 shrink-0 -rotate-90', RING[tone(props.window)]]}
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
        stroke-dasharray={`${Math.min(1, props.window.utilization) * C} ${C}`}
      />
    </svg>
  );
}

/**
 * The sidebar's foot, the one place for who and where you are: a card with
 * the plan account in use and how much of its tightest limit is spent, as
 * BoardUI's sidebar ends in its team card. It is one button with one menu,
 * as wide as the card: the limits first, so checking them takes one click,
 * then Settings, Providers, and Server. Without a plan, the card names the
 * server.
 */
export default function ServerMenu() {
  const id = createUniqueId();
  let popover: HTMLDivElement | undefined;
  const [open, setOpen] = createSignal(false, { name: 'serverMenuOpen' });
  const usage = useTopic('plan.usage', () => ({}));
  const account = createMemo(() => current(usage() ?? []), {
    name: 'planAccount',
  });
  const limit = createMemo(() => tightest(account()), {
    name: 'planTightest',
  });
  const go = () => {
    popover?.hidePopover();
    closeDrawer();
  };
  return (
    <>
      <button
        type="button"
        popovertarget={id}
        aria-expanded={open() ? 'true' : 'false'}
        style={{ 'anchor-name': `--${id}` }}
        class={[
          'flex h-12 w-full items-center gap-2 rounded-card border-2 bg-field pr-2.5 pl-1.5 text-left transition-colors hover:border-line-strong touch:h-13',
          open() ? 'border-line-strong' : 'border-transparent',
        ]}
      >
        <span class="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-surface shadow-raised">
          <Logo size={16} />
        </span>
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="truncate text-ui font-medium text-fg">Bica</span>
          <span class="truncate text-meta text-muted">
            <Loading fallback={location.hostname}>
              {account()?.name ?? location.hostname}
            </Loading>
          </span>
        </span>
        <Loading>
          <Show
            when={limit()}
            fallback={<ChevronsUpDownIcon class="size-4 shrink-0 text-muted" />}
          >
            {(w) => (
              <span
                class={[
                  'flex shrink-0 items-center gap-1.5 text-meta tabular-nums',
                  INK[tone(w())],
                ]}
              >
                <span>
                  {percent(w())}%<span class="sr-only"> of plan used</span>
                </span>
                <UsageRing window={w()} />
              </span>
            )}
          </Show>
        </Loading>
      </button>
      <MenuPopover
        ref={(el) => (popover = el)}
        id={id}
        label={`Bica on ${location.hostname}`}
        place="top-start"
        width="anchor"
        onToggle={setOpen}
      >
        <Loading>
          <Show when={account()}>
            {(u) => <Usage list={usage() ?? []} current={u()} />}
          </Show>
        </Loading>
        <nav class="flex flex-col p-1" aria-label="Settings">
          <MenuLink
            href={paths.settings()}
            icon={SettingsIcon}
            label="Settings"
            onClick={go}
          />
          <MenuLink
            href={paths.settings('providers')()}
            icon={ProviderIcon}
            label="Providers"
            onClick={go}
          />
          <MenuLink
            href={paths.settings('server')()}
            icon={ServerIcon}
            label="Server"
            note={location.hostname}
            onClick={go}
          />
        </nav>
      </MenuPopover>
    </>
  );
}
