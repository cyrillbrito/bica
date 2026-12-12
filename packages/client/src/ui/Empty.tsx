import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';

/**
 * A quiet centred message filling the space: not found, nothing picked.
 * With `icon` and `title` it becomes a small empty state: the icon on a
 * raised tile, as BoardUI draws a featured icon, a title, a line or two
 * saying what goes here and how to get one, and an optional action.
 */
export default function Empty(props: {
  children: JSX.Element;
  icon?: JSX.Element;
  title?: string;
  action?: JSX.Element;
  // Red icon tile: something failed.
  danger?: boolean;
  class?: string;
}) {
  return (
    <div
      class={[
        'grid flex-1 place-items-center p-6 text-center text-body-regular text-muted',
        props.class,
      ]}
    >
      <Show when={props.icon || props.title} fallback={props.children}>
        <div class="appear flex max-w-sm flex-col items-center gap-1">
          <Show when={props.icon}>
            <span
              class={[
                'mb-3 grid size-10 place-items-center rounded-card [&_svg]:size-5',
                props.danger
                  ? 'bg-danger-tint text-danger-tint-ink'
                  : 'border border-line bg-surface text-muted shadow-control',
              ]}
            >
              {props.icon}
            </span>
          </Show>
          <Show when={props.title}>
            <p class="text-body-medium text-fg">{props.title}</p>
          </Show>
          <div class="text-pretty">{props.children}</div>
          <Show when={props.action}>
            <div class="mt-4 flex items-center gap-2">{props.action}</div>
          </Show>
        </div>
      </Show>
    </div>
  );
}
