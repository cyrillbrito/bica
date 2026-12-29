// A group of settings in BoardUI's look, built from its free recipes rather
// than its Pro settings modal: the grey tray (background-secondary, 20px)
// that holds a white card, as on BoardUI's home page widgets, with rows split
// by hairlines, a label and a grey line at the start and the control at the
// end. It has no behavior, so it wraps nothing from UI SDK; a toggle row's
// whole label presses its switch.
//
// Departures: BoardUI has no settings component in its free tier, so there's
// no twin to measure against. The tray is 4px around a 16px card, so the
// corners stay concentric, where BoardUI's widgets use 10px around a 10px
// card. Titles, notes, add rows, and read-only values are ours.
import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';

import { Switch } from '../switch/Switch';

/** The grey tray that holds a white card and the title and note around it. */
export const trayClass = 'flex min-w-0 flex-col rounded-tray bg-panel p-1';

/** The white card in a tray, its corners concentric with the tray's (20 − 4). */
export const trayCardClass =
  'flex flex-col divide-y divide-line overflow-hidden rounded-sheet border border-line bg-surface shadow-raised';

/**
 * A row's padding and layout; add `items-*`. What sits on the tray itself takes
 * 15px instead of 14: the card's border is the other one, so their edges meet.
 */
const ROW = 'flex min-h-13 min-w-0 gap-3 px-3.5 py-2.5';

/**
 * A group of settings: an optional title and line on the tray, a white card
 * of rows, and an optional note under it. Without `children` the tray holds
 * only `bare` content.
 */
export function SettingsCard(props: {
  title?: JSX.Element;
  description?: JSX.Element;
  /** At the end of the title: a switch, a count, a button. */
  aside?: JSX.Element;
  children?: JSX.Element;
  /** Content laid straight on the tray instead of in the white card. */
  bare?: JSX.Element;
  footer?: JSX.Element;
  class?: string;
}) {
  return (
    <section class={[trayClass, props.class]}>
      <TrayHeader
        title={props.title}
        description={props.description}
        aside={props.aside}
      />
      <Show when={props.children}>
        <div class={trayCardClass}>{props.children}</div>
      </Show>
      <Show when={props.bare}>
        <div class="px-3.75 pb-2">{props.bare}</div>
      </Show>
      <Show when={props.footer}>
        <div class={trayFooterClass}>{props.footer}</div>
      </Show>
    </section>
  );
}

/** A tray's title, its grey line, and what sits at the end; nothing when all are empty. */
export function TrayHeader(props: {
  title?: JSX.Element;
  description?: JSX.Element;
  aside?: JSX.Element;
}) {
  return (
    <Show when={props.title || props.description || props.aside}>
      <header class="flex min-h-10 items-center gap-3 px-3.75 pt-2 pb-2.5">
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <Show when={props.title}>
            <h2 class="text-body-medium text-fg">{props.title}</h2>
          </Show>
          <Show when={props.description}>
            <p class="text-caption-1-regular text-pretty text-muted">
              {props.description}
            </p>
          </Show>
        </div>
        {props.aside}
      </header>
    </Show>
  );
}

/** The grey note under a tray's card. */
export const trayFooterClass =
  'px-3.75 pt-2 pb-1.5 text-caption-1-regular text-pretty text-muted';

function Label(props: { label: JSX.Element; hint?: JSX.Element }) {
  return (
    <span class="flex min-w-0 flex-1 flex-col gap-0.5">
      <span class="text-body-regular text-fg">{props.label}</span>
      <Show when={props.hint}>
        <span class="text-caption-1-regular text-muted">{props.hint}</span>
      </Show>
    </span>
  );
}

/** One setting: its name and grey line at the start, the control at the end. */
export function SettingsRow(props: {
  label: JSX.Element;
  hint?: JSX.Element;
  children: JSX.Element;
}) {
  return (
    <div class={[ROW, 'items-center max-sm:flex-col max-sm:items-stretch']}>
      <Label label={props.label} hint={props.hint} />
      <div class="flex min-w-0 shrink-0 items-center gap-1.5 max-sm:self-start">
        {props.children}
      </div>
    </div>
  );
}

/** An on/off setting: the whole row presses its switch, unless it's `disabled`. */
export function SettingsToggle(props: {
  label: JSX.Element;
  hint?: JSX.Element;
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      class={[
        ROW,
        'items-center transition-colors',
        props.disabled ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-hover',
      ]}
    >
      <Label label={props.label} hint={props.hint} />
      <Switch
        checked={props.checked}
        disabled={props.disabled}
        onCheckedChange={(on) => props.onChange(on)}
      />
    </label>
  );
}

/** The last row of a card that adds to its list: a plus on a dashed tile, and "Add …". */
export const addRowClass =
  'group/add flex min-h-13 w-full items-center gap-3 px-3.5 py-2.5 text-start text-body-regular text-muted transition-colors hover:bg-hover hover:text-fg disabled:pointer-events-none';

/** The dashed tile an add row's plus sits on, as big as a row's icon tile. */
export const addTileClass =
  'grid size-8 shrink-0 place-items-center rounded-lg border border-dashed border-line-strong transition-colors group-hover/add:border-line-active group-hover/add:bg-surface';

/**
 * A read-only value at the end of a row, such as an address or a commit:
 * BoardUI's grey value field, filled like an input but not one.
 */
export const valueClass =
  'inline-flex h-8 min-w-0 items-center gap-1 rounded-lg bg-field px-2.5 font-mono text-caption-1-regular text-fg [&>span]:truncate';
