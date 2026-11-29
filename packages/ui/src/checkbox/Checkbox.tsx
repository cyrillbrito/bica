// BoardUI's checkbox (https://www.boardui.com/components/checkbox, MIT): a
// 16px white box with a hairline edge that fills with the blue gradient when
// checked, its white tick drawing itself in, and a dash when partly checked.
// The behavior is UI SDK's Checkbox: Space toggles, `indeterminate` is
// announced as mixed, and it joins a form and a Field.
//
// Departures: UI SDK's checkbox is the box itself, a button, where React
// Aria's is a label around a hidden input, so the box is the focus target
// and the label wraps it. BoardUI's label stays fg when disabled, and so
// does this one.
import type { JSX } from '@solidjs/web';
import {
  Checkbox as Root,
  CheckboxGroup as Group,
  CheckboxIndicator,
} from '@ui-sdk/solid/checkbox';
import { children, omit, Show } from 'solid-js';

const BOX = [
  'group/box flex size-4 shrink-0 items-center justify-center rounded-sm text-on-fill outline-none',
  'transition-[background-color,border-color,box-shadow] duration-150',
  // Unchecked: a white box with an edge that darkens on hover, over the
  // whole label when there is one.
  'not-data-checked:not-data-indeterminate:border not-data-checked:not-data-indeterminate:border-control-line not-data-checked:not-data-indeterminate:bg-surface not-data-checked:not-data-indeterminate:shadow-control',
  'not-data-disabled:hover:border-control-line-hover not-data-disabled:group-hover/check:border-control-line-hover',
  // Checked or mixed: BoardUI's primary gradient, lighter on hover.
  'data-checked:bg-linear-to-b data-checked:from-accent data-checked:to-accent-fill data-checked:shadow-checked',
  'data-indeterminate:bg-linear-to-b data-indeterminate:from-accent data-indeterminate:to-accent-fill data-indeterminate:shadow-checked',
  'not-data-disabled:hover:from-accent-hover not-data-disabled:hover:to-accent not-data-disabled:group-hover/check:from-accent-hover not-data-disabled:group-hover/check:to-accent',
  'focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2',
  'data-disabled:cursor-not-allowed data-disabled:opacity-50',
].join(' ');

type RootProps = Parameters<typeof Root>[0];

export function Checkbox(
  props: Omit<RootProps, 'class' | 'children'> & {
    /** The label beside the box. Without one, name it with `aria-label` or a FieldLabel. */
    children?: JSX.Element;
    class?: string;
  },
) {
  const label = children(() => props.children);
  const rest = omit(props, 'class', 'children');
  const box = () => (
    <Root {...rest} class={[BOX, label() ? undefined : props.class]}>
      <CheckboxIndicator class="contents">
        <svg viewBox="0 0 16 16" fill="none" class="size-4" aria-hidden="true">
          <path
            class="group-data-indeterminate/box:hidden motion-safe:animate-check-draw"
            d="M4 7.7002L6.64645 10.3466C6.84171 10.5419 7.15829 10.5419 7.35355 10.3466L12 5.7002"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            pathLength="1"
            stroke-dasharray="1"
          />
          <path
            class="not-group-data-indeterminate/box:hidden"
            d="M4.5 8H8H11.5"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          />
        </svg>
      </CheckboxIndicator>
    </Root>
  );
  return (
    <Show when={label()} fallback={box()}>
      <label
        class={[
          'group/check inline-flex cursor-pointer items-center gap-2 select-none has-data-disabled:cursor-not-allowed',
          props.class,
        ]}
      >
        {box()}
        <span class="text-body-medium text-fg">{label()}</span>
      </label>
    </Show>
  );
}

/** Checkboxes that share a name and a value: the checked ones' values. */
export function CheckboxGroup(
  props: Omit<Parameters<typeof Group>[0], 'class'> & { class?: string },
) {
  const rest = omit(props, 'class');
  return <Group {...rest} class={['flex flex-col gap-2.5', props.class]} />;
}
