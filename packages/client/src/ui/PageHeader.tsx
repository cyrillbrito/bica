import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';

/**
 * The top of a page that isn't a session: its title, a muted line saying
 * what the page is for, and its actions on the right. Quiet, after Linear's
 * page titles: no icon tile, no hero.
 */
export default function PageHeader(props: {
  title: JSX.Element;
  description?: JSX.Element;
  actions?: JSX.Element;
}) {
  return (
    <header class="flex items-start gap-3">
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <h1 class="text-title-2-medium text-balance [overflow-wrap:anywhere]">
          {props.title}
        </h1>
        <Show when={props.description}>
          <p class="text-body-regular text-pretty text-muted">
            {props.description}
          </p>
        </Show>
      </div>
      <Show when={props.actions}>
        <div class="flex shrink-0 items-center gap-1">{props.actions}</div>
      </Show>
    </header>
  );
}
