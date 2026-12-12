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

// The limit closest to running out, on the account the next request takes.
function tightest(list: ProviderUsage[]) {
  const p =
    list.find((u) => u.inUse && u.windows.length) ??
    list.find((u) => u.windows.length);
  return p?.windows.toSorted((a, b) => b.utilization - a.utilization)[0];
}

function Usage(props: { list: ProviderUsage[] }) {
  const accounts = () => props.list.filter((u) => u.windows.length);
  return (
    <Show
      when={accounts().length}
      fallback={
        <p class="text-meta text-muted">
          Sign in to a plan to see its limits here.
        </p>
      }
    >
      <For each={accounts()} keyed={(u) => u.id}>
        {(u) => (
          <div class="flex flex-col gap-2.5">
            <span class="-mb-0.5 flex min-w-0 items-center gap-1.5 text-meta font-medium text-muted">
              <span class="truncate">{u().name}</span>
              <Show when={u().inUse && accounts().length > 1}>
                <span class="shrink-0">· in use</span>
              </Show>
            </span>
            <For each={u().windows} keyed={(w) => w.key}>
              {(w) => (
                <Progress
                  value={percent(w())}
                  tone={
                    w().limited
                      ? 'danger'
                      : w().utilization >= 0.8
                        ? 'warn'
                        : 'plain'
                  }
                  label={
                    <>
                      {w().label}
                      <span class="truncate text-meta text-muted">
                        <Show when={w().limited}> · at the limit</Show>
                        <Show when={w().resetsAt}>
                          {(at) => <> · resets in {timeUntil(at())}</>}
                        </Show>
                      </span>
                    </>
                  }
                />
              )}
            </For>
          </div>
        )}
      </For>
    </Show>
  );
}

function MenuLink(props: {
  href: string;
  icon: Icon;
  label: string;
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
    </a>
  );
}

// The tightest limit as a ring, toned as the menu's bars are.
function UsageRing(props: { window: PlanWindow }) {
  const C = 2 * Math.PI * 6;
  return (
    <svg
      class={[
        'size-4.5 shrink-0 -rotate-90',
        props.window.limited
          ? 'text-danger'
          : props.window.utilization >= 0.8
            ? 'text-warn'
            : 'text-muted',
      ]}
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
 * The sidebar's foot, the one place for who and where you are: the server
 * this page talks to and the plan account in use, with a ring for the
 * tightest limit beside it. The server and account sit on a filled card, as
 * BoardUI's sidebar ends in its team card, and the ring stays outside it so
 * the card reads as one button. Each opens its own panel, upward, so checking
 * usage never means going through the menu: the card opens Settings,
 * Providers, and Server; the ring opens every limit of every account with
 * when it resets.
 */
export default function ServerMenu() {
  const id = createUniqueId();
  const usageId = createUniqueId();
  let popover: HTMLDivElement | undefined;
  const [menuOpen, setMenuOpen] = createSignal(false, {
    name: 'serverMenuOpen',
  });
  const [usageOpen, setUsageOpen] = createSignal(false, {
    name: 'usagePanelOpen',
  });
  const usage = useTopic('plan.usage', () => ({}));
  const limit = createMemo(() => tightest(usage() ?? []), {
    name: 'planTightest',
  });
  const account = createMemo(
    () => {
      const list = usage() ?? [];
      return (list.find((u) => u.inUse) ?? list.find((u) => u.windows.length))
        ?.name;
    },
    { name: 'planAccount' },
  );
  const go = () => {
    popover?.hidePopover();
    closeDrawer();
  };
  return (
    <div
      class="flex items-center gap-1"
      style={{ 'anchor-name': `--${id}, --${usageId}` }}
    >
      <button
        type="button"
        popovertarget={id}
        aria-expanded={menuOpen() ? 'true' : 'false'}
        class={[
          'flex h-12 min-w-0 flex-1 items-center gap-2 rounded-card border-2 bg-field pl-1.5 text-left transition-colors hover:border-line-strong touch:h-13',
          menuOpen() ? 'border-line-strong' : 'border-transparent',
        ]}
      >
        <span class="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-surface shadow-raised">
          <Logo size={16} />
        </span>
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="truncate text-ui font-medium text-fg">Bica</span>
          <span class="truncate text-meta text-muted">
            {location.hostname}
            <Loading>
              <Show when={account()}>{(a) => <> · {a()}</>}</Show>
            </Loading>
          </span>
        </span>
        <ChevronsUpDownIcon class="mr-1 size-4 shrink-0 text-muted" />
      </button>
      <Loading>
        <Show when={limit()}>
          {(w) => (
            <button
              type="button"
              popovertarget={usageId}
              aria-expanded={usageOpen() ? 'true' : 'false'}
              title={`Plan usage ${percent(w())}%`}
              aria-label={`Plan usage ${percent(w())}%`}
              class="grid size-8 shrink-0 place-items-center rounded-md transition-colors hover:bg-hover aria-expanded:bg-hover touch:size-11"
            >
              <UsageRing window={w()} />
            </button>
          )}
        </Show>
      </Loading>
      <MenuPopover
        ref={(el) => (popover = el)}
        id={id}
        label={`Bica on ${location.hostname}`}
        place="top-start"
        width="sm"
        card="p-1"
        onToggle={setMenuOpen}
      >
        <nav class="flex flex-col" aria-label="Settings">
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
            onClick={go}
          />
        </nav>
      </MenuPopover>
      <MenuPopover
        id={usageId}
        label="Plan usage"
        place="top-start"
        width="sm"
        card="gap-3 p-3"
        onToggle={setUsageOpen}
      >
        <h2 class="text-ui font-medium text-fg">Plan usage</h2>
        <Loading>
          <Usage list={usage() ?? []} />
        </Loading>
      </MenuPopover>
    </div>
  );
}
