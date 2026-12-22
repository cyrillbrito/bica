import type { JSX } from '@solidjs/web';

import { SuccessIcon } from '@bica/ui/icons/icons';

/** A step's question, one line on why, and what answers it. */
export function StepBody(props: {
  title: string;
  about: JSX.Element;
  children: JSX.Element;
}) {
  return (
    <div class="flex flex-col gap-6 appear">
      <div class="flex flex-col gap-1.5">
        <h1 class="text-display font-medium text-balance">{props.title}</h1>
        <p class="text-pretty text-muted">{props.about}</p>
      </div>
      {props.children}
    </div>
  );
}

/** What a finished step holds, with a way to add or change it. */
export function Done(props: { children: JSX.Element; action?: JSX.Element }) {
  return (
    <div class="flex min-h-12 items-center gap-2.5 rounded-card border border-line bg-surface py-2 pr-2 pl-3.5 shadow-raised appear">
      <SuccessIcon class="size-4 shrink-0 text-running" />
      <span class="min-w-0 flex-1 truncate font-medium">{props.children}</span>
      {props.action}
    </div>
  );
}
