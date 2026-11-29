// BoardUI's card (the card recipe in its patterns,
// https://www.boardui.com/docs/patterns, MIT): a white surface with a
// hairline border on the page, flat. Its padding and header follow
// BoardUI's auth card, the free card that has them: 24px inside, a 20px
// medium title, and a grey line 6px under it. It has no behavior, so it
// wraps nothing from UI SDK.
//
// Departures: BoardUI's 24px corners (`rounded-3xl`) take the tray radius,
// 20px, the largest the lint rule allows. The header's action slot and the
// footer are ours; BoardUI's recipe has neither.
import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';

export function Card(props: { class?: string; children: JSX.Element }) {
  return (
    <section
      class={[
        'flex min-w-0 flex-col gap-6 rounded-tray border border-line bg-surface p-6',
        props.class,
      ]}
    >
      {props.children}
    </section>
  );
}

/** A title, an optional line under it, and actions at the end. */
export function CardHeader(props: {
  title: JSX.Element;
  description?: JSX.Element;
  /** Buttons or a menu at the end of the header. */
  action?: JSX.Element;
  class?: string;
}) {
  return (
    <header class={['flex min-w-0 items-start gap-3', props.class]}>
      <div class="flex min-w-0 flex-1 flex-col gap-1.5">
        <h3 class="text-title-2-medium text-fg">{props.title}</h3>
        <Show when={props.description}>
          <p class="text-body-regular text-muted">{props.description}</p>
        </Show>
      </div>
      <Show when={props.action}>
        <div class="flex shrink-0 items-center gap-2">{props.action}</div>
      </Show>
    </header>
  );
}

export function CardFooter(props: { class?: string; children: JSX.Element }) {
  return (
    <footer
      class={[
        '-mx-6 -mb-6 flex items-center justify-end gap-2 border-t border-separator px-6 py-4',
        props.class,
      ]}
    >
      {props.children}
    </footer>
  );
}
