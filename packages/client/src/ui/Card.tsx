import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';

import { Switch } from './Switch';

/** A list of rows: a white card with a hairline edge, split by hairlines. */
export const listClass =
  'flex flex-col divide-y divide-line overflow-hidden rounded-card border border-line bg-surface';

/** A row of a `listClass` list, with its own `items-*`; links add `hover:bg-hover`. */
export const rowClass = 'flex min-w-0 gap-3 px-4 py-3';

/** A small muted line under a list: when times fire, where files live. */
export const noteClass = 'px-1 text-meta text-muted';

/**
 * A section of a page: a title and a line on the page, both optional, a white
 * card of rows with a hairline edge, and an optional line under it. Flat,
 * so the page and the card are the only two steps. Without `children` it
 * holds only `bare` content.
 */
export function Card(props: {
  /** Left out when it would repeat the page's own title. */
  title?: JSX.Element;
  description?: JSX.Element;
  /** Right of the title: a switch, a count, a button. */
  aside?: JSX.Element;
  children?: JSX.Element;
  /** Content laid straight on the page instead of in the white card. */
  bare?: JSX.Element;
  footer?: JSX.Element;
  class?: string;
}) {
  return (
    <section class={['flex flex-col gap-2', props.class]}>
      <Show when={props.title || props.description || props.aside}>
        <header class="flex min-h-7 items-end gap-3">
          <div class="flex min-w-0 flex-1 flex-col gap-0.5">
            <Show when={props.title}>
              <h2 class="text-ui font-medium">{props.title}</h2>
            </Show>
            <Show when={props.description}>
              <p class="text-meta text-pretty text-muted">
                {props.description}
              </p>
            </Show>
          </div>
          {props.aside}
        </header>
      </Show>
      <Show when={props.children}>
        <div class={listClass}>{props.children}</div>
      </Show>
      {props.bare}
      <Show when={props.footer}>
        <div class={noteClass}>{props.footer}</div>
      </Show>
    </section>
  );
}

/** The last row of a Card that adds to its list: a plus and "Add …". */
export const addRowClass =
  'flex h-11 items-center gap-3 px-4 text-muted transition-colors hover:bg-hover hover:text-fg disabled:pointer-events-none';

/** One setting in a Card: its name and hint, and the control on the right. */
export function Setting(props: {
  label: JSX.Element;
  hint?: JSX.Element;
  children: JSX.Element;
}) {
  return (
    <div class={[rowClass, 'items-start max-sm:flex-col max-sm:items-stretch']}>
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span>{props.label}</span>
        <Show when={props.hint}>
          <span class="text-meta text-muted">{props.hint}</span>
        </Show>
      </span>
      <div class="flex shrink-0 items-center gap-1 max-sm:self-start">
        {props.children}
      </div>
    </div>
  );
}

/** An on/off setting: the whole row toggles it, unless it's `disabled`. */
export function Toggle(props: {
  label: JSX.Element;
  hint?: JSX.Element;
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      class={[
        rowClass,
        'items-start transition-colors',
        { 'hover:bg-hover': !props.disabled },
      ]}
    >
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span>{props.label}</span>
        <Show when={props.hint}>
          <span class="text-meta text-muted">{props.hint}</span>
        </Show>
      </span>
      <Switch
        class="mt-0.5"
        checked={props.checked}
        disabled={props.disabled}
        onChange={props.onChange}
      />
    </label>
  );
}
