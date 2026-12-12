import type { JSX } from '@solidjs/web';

/** A panel's header: tabs or a title, and its own buttons at the end. */
export function PanelHeader(props: {
  children: JSX.Element;
  end?: JSX.Element;
}) {
  return (
    <header class="flex h-12 shrink-0 items-center gap-1 px-2">
      <div class="flex min-w-0 flex-1 items-center">{props.children}</div>
      {props.end}
    </header>
  );
}
