import { For } from 'solid-js';

import { buttonClass, buttonLabelClass } from '@bica/ui/button/Button';
import {
  Tooltip,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger,
} from '@bica/ui/tooltip/Tooltip';

export const trigger = buttonClass({ size: 'small' });
const label = buttonLabelClass('small');

export function Open() {
  return (
    <Tooltip defaultOpen>
      <TooltipTrigger class={trigger}>
        <span class={label}>Share</span>
      </TooltipTrigger>
      <TooltipContent>Anyone with the link can view</TooltipContent>
    </Tooltip>
  );
}

export function Sizes() {
  return (
    <div class="flex flex-col items-center gap-16">
      <For each={['sm', 'md'] as const}>
        {(size) => (
          <Tooltip defaultOpen>
            <TooltipTrigger class={trigger}>
              <span class={label}>{size}</span>
            </TooltipTrigger>
            <TooltipContent size={size}>
              Anyone with the link can view
            </TooltipContent>
          </Tooltip>
        )}
      </For>
    </div>
  );
}

export function WithShortcut() {
  return (
    <Tooltip defaultOpen shortcut="mod+e">
      <TooltipTrigger class={trigger}>
        <span class={label}>Archive</span>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        Archive session
        <TooltipShortcut />
      </TooltipContent>
    </Tooltip>
  );
}

// Pinned to the top corner, it has no room above and flips below, then
// shifts in from the edge.
export function Flipped() {
  return (
    <div class="fixed top-2 right-2">
      <Tooltip defaultOpen>
        <TooltipTrigger class={trigger}>
          <span class={label}>Edge</span>
        </TooltipTrigger>
        <TooltipContent>Flips below and shifts in from the edge</TooltipContent>
      </Tooltip>
    </div>
  );
}

export function Sides() {
  return (
    <div class="grid grid-cols-2 gap-x-40 gap-y-16">
      <For each={['top', 'right', 'bottom', 'left'] as const}>
        {(side) => (
          <Tooltip defaultOpen>
            <TooltipTrigger class={trigger}>
              <span class={label}>{side}</span>
            </TooltipTrigger>
            <TooltipContent side={side}>On the {side}</TooltipContent>
          </Tooltip>
        )}
      </For>
    </div>
  );
}
