// A list of rows on a page, such as schedules, artifacts, or proposals, in
// BoardUI's look: the grey tray that holds a white card, as Settings groups
// its rows (SettingsCard), with an optional title and a grey note on the
// tray. The rows are plain classes, since a row can be a link, a button, or
// a list item, and there's no behavior to wrap.
//
// Departure: BoardUI has no list component in its free tier; this is the
// tray recipe from its home page's widgets, as SettingsCard uses it.
import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';

import {
  TrayHeader,
  trayCardClass,
  trayClass,
  trayFooterClass,
} from '../settings-card/SettingsCard';

/** A tray holding a white card of `<li>` rows, with its title and note. */
export function List(props: {
  title?: JSX.Element;
  description?: JSX.Element;
  /** At the end of the title: a count, a button. */
  aside?: JSX.Element;
  footer?: JSX.Element;
  class?: string;
  children: JSX.Element;
}) {
  return (
    <section class={[trayClass, props.class]}>
      <TrayHeader
        title={props.title}
        description={props.description}
        aside={props.aside}
      />
      <ul class={trayCardClass}>{props.children}</ul>
      <Show when={props.footer}>
        <p class={trayFooterClass}>{props.footer}</p>
      </Show>
    </section>
  );
}

/** A row of the list; add `items-*`, and `hover:bg-hover` on a link. */
export const rowClass = 'flex min-w-0 gap-3 px-3.5 py-3';
