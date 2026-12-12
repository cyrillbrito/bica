import { Show } from 'solid-js';

import { DrawnCheckIcon } from '../icons/icons';

/**
 * The box of a checkbox, or the dot of a radio, inside a row that carries
 * the role and `group/opt`, drawn as BoardUI's Checkbox and Radio draw
 * theirs: a white box on a hairline with a small shadow, filled with the
 * blue gradient when picked, where the check draws in or the dot grows.
 */
export function CheckMark(props: { on: boolean; radio?: boolean }) {
  return (
    <span
      aria-hidden="true"
      class={[
        'grid size-4 shrink-0 place-items-center transition-[background-color,border-color,box-shadow] duration-150 [&_svg]:size-3 [&_svg]:stroke-3',
        props.radio ? 'rounded-full' : 'rounded-sm',
        props.on
          ? 'bg-linear-to-b from-accent to-accent-fill text-on-fill shadow-checked'
          : 'border border-control-line bg-surface shadow-control group-hover/opt:border-control-line-hover',
      ]}
    >
      <Show when={props.on}>
        <Show
          when={!props.radio}
          fallback={<span class="swap-in size-1.5 rounded-full bg-on-fill" />}
        >
          <DrawnCheckIcon />
        </Show>
      </Show>
    </span>
  );
}
