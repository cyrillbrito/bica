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
import { Popover } from '../../ui/Popover';
import { Progress } from '../../ui/Progress';
import {
  ChevronsUpDownIcon,
  ProviderIcon,
  ServerIcon,
  type Icon,
} from '../../ui/icons';
import { timeUntil } from '../../ui/time';

function percent(w: PlanWindow) {
  return Math.round(w.utilization * 100);
}

// Near a limit, the number turns to warn you; at one, to stop you.
function tone(w: PlanWindow) {
  if (w.limited) return 'text-danger-ink';
  return w.utilization >= 0.8 ? 'text-warn-ink' : '';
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
        <p class="text-body-2-regular text-muted">
          Sign in to a plan to see its limits here.
        </p>
      }
    >
      <For each={accounts()} keyed={(u) => u.id}>
        {(u) => (
          <div class="flex flex-col gap-2.5">
            <span class="-mb-0.5 flex min-w-0 items-center gap-1.5 text-caption-1-medium text-muted">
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
                      <span class="truncate text-body-2-regular text-muted">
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
      class="flex h-8 items-center gap-2 rounded-lg px-2 text-body-regular text-muted transition-colors hover:bg-panel-hover hover:text-fg touch:h-11 [&>svg]:size-4"
      onClick={() => props.onClick()}
    >
      {props.icon({})}
      {props.label}
    </a>
  );
}

/**
 * The one place for who and where you are: the server this page talks to,
 * and how much of your plan is left. The trigger shows the tightest limit;
 * the menu lists every limit of every account, with when it resets.
 */
export default function ServerMenu() {
  const id = createUniqueId();
  let popover: HTMLDivElement | undefined;
  const [open, setOpen] = createSignal(false, { name: 'serverMenuOpen' });
  const usage = useTopic('plan.usage', () => ({}));
  const limit = createMemo(() => tightest(usage() ?? []), {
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
        style={{ 'anchor-name': `--${id}` }}
        aria-expanded={open() ? 'true' : 'false'}
        class="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-panel-hover aria-expanded:bg-panel-hover"
      >
        <span class="grid size-7 shrink-0 place-items-center rounded-full border border-line bg-surface">
          <Logo size={16} />
        </span>
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="truncate text-body-medium">Bica</span>
          <span class="truncate text-caption-1-regular text-muted">
            {location.hostname}
            <Loading>
              <Show when={limit()}>
                {(w) => (
                  <>
                    {' · '}
                    <span class={['tabular-nums', tone(w())]}>
                      {percent(w())}% used
                    </span>
                  </>
                )}
              </Show>
            </Loading>
          </span>
        </span>
        <ChevronsUpDownIcon class="size-4 shrink-0 text-muted" />
      </button>
      <Popover
        ref={(el) => (popover = el)}
        id={id}
        label={`Bica on ${location.hostname}`}
        width="sm"
        card="gap-3 p-3"
        onToggle={setOpen}
      >
        <h2 class="text-body-medium text-fg">Bica on {location.hostname}</h2>
        <Loading>
          <Usage list={usage() ?? []} />
        </Loading>
        <div class="-mx-1.5 -mb-1.5 flex flex-col border-t border-line pt-1">
          <MenuLink
            href={paths.settings('providers')()}
            icon={ProviderIcon}
            label="Accounts"
            onClick={go}
          />
          <MenuLink
            href={paths.settings('server')()}
            icon={ServerIcon}
            label="Server"
            onClick={go}
          />
        </div>
      </Popover>
    </>
  );
}
