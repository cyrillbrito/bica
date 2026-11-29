// BoardUI's switch (https://www.boardui.com/components/switch, MIT): a grey
// track that fills with the blue gradient, and a white thumb with a small
// embossed chip that slides across. Three sizes (sm 28×16, md 42×24, lg
// 56×32) and two shapes, pill and rectangle. The behavior is UI SDK's
// Switch: Space toggles, it announces on and off, and it joins a form and a
// Field.
//
// Departures: UI SDK's switch is the track itself, a button, where React
// Aria's is a label around a hidden input, so the track is the focus target
// and the label wraps it. The rectangle shape's radii round to the package's
// radius set (BoardUI: track 3px, 4.5px, 6px; thumb 1px, 1.5px, 2px; chip
// 0.5px, 0.75px, 1px, for sm, md, lg).
import type { JSX } from '@solidjs/web';
import { Switch as Root, SwitchThumb } from '@ui-sdk/solid/switch';
import { children, omit, Show } from 'solid-js';

export type SwitchSize = 'sm' | 'md' | 'lg';
export type SwitchShape = 'pill' | 'rectangle';

type Part = { pill: string; rectangle: string };

const SIZE: Record<
  SwitchSize,
  {
    track: string;
    trackRadius: Part;
    onShadow: string;
    thumb: string;
    thumbRadius: Part;
    chip: string;
    chipRadius: Part;
  }
> = {
  sm: {
    track: 'h-4 w-7',
    trackRadius: { pill: 'rounded-full', rectangle: 'rounded-sm' },
    onShadow:
      'data-checked:shadow-[inset_0_1px_0_0_rgb(255_255_255/0.25),inset_0_0_0_0.5px_var(--color-accent)]',
    thumb:
      'size-3 start-0.5 top-0.5 group-data-checked/switch:translate-x-3 rtl:group-data-checked/switch:-translate-x-3',
    thumbRadius: { pill: 'rounded-full', rectangle: 'rounded-cell' },
    chip: 'size-[5px] border-[0.25px] shadow-[0_2px_2px_0_rgb(0_0_0/0.03)]',
    chipRadius: { pill: 'rounded-full', rectangle: 'rounded-none' },
  },
  md: {
    track: 'h-6 w-[42px]',
    trackRadius: { pill: 'rounded-full', rectangle: 'rounded-sm' },
    onShadow:
      'data-checked:shadow-[inset_0_1.5px_0_0_rgb(255_255_255/0.25),inset_0_0_0_0.75px_var(--color-accent)]',
    thumb:
      'size-[18px] start-[3px] top-[3px] group-data-checked/switch:translate-x-[18px] rtl:group-data-checked/switch:-translate-x-[18px]',
    thumbRadius: { pill: 'rounded-full', rectangle: 'rounded-cell' },
    chip: 'size-[7.5px] border-[0.375px] shadow-[0_3px_3px_0_rgb(0_0_0/0.03)]',
    chipRadius: { pill: 'rounded-full', rectangle: 'rounded-none' },
  },
  lg: {
    track: 'h-8 w-14',
    trackRadius: { pill: 'rounded-full', rectangle: 'rounded-md' },
    onShadow: 'data-checked:shadow-checked',
    thumb:
      'size-6 start-1 top-1 group-data-checked/switch:translate-x-6 rtl:group-data-checked/switch:-translate-x-6',
    thumbRadius: { pill: 'rounded-full', rectangle: 'rounded-cell' },
    chip: 'size-[10px] border-[0.5px] shadow-[0_4px_4px_0_rgb(0_0_0/0.03)]',
    chipRadius: { pill: 'rounded-full', rectangle: 'rounded-cell' },
  },
};

export function Switch(
  props: Omit<Parameters<typeof Root>[0], 'class' | 'children'> & {
    size?: SwitchSize;
    shape?: SwitchShape;
    /** The label beside it. Without one, name it with `aria-label` or a FieldLabel. */
    children?: JSX.Element;
    class?: string;
  },
) {
  const label = children(() => props.children);
  const rest = omit(props, 'size', 'shape', 'class', 'children');
  const size = () => SIZE[props.size ?? 'md'];
  const shape = () => props.shape ?? 'pill';
  const control = () => (
    <Root
      {...rest}
      class={[
        'group/switch relative shrink-0 not-data-checked:bg-field outline-none transition-colors duration-200',
        'data-checked:bg-linear-to-b data-checked:from-accent data-checked:to-accent-fill',
        'focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2',
        'data-disabled:cursor-not-allowed data-disabled:opacity-50',
        size().track,
        size().trackRadius[shape()],
        size().onShadow,
        label() ? undefined : props.class,
      ]}
    >
      <SwitchThumb
        class={[
          'absolute flex items-center justify-center',
          'bg-linear-to-b from-on-fill from-[43.837%] to-thumb-subtle',
          'shadow-[0_3px_3px_0_rgb(0_0_0/0.03),0_0.75px_0_0_rgb(0_0_0/0.05)]',
          'transition-transform duration-200',
          size().thumb,
          size().thumbRadius[shape()],
        ]}
      >
        {/* BoardUI runs the chip's gradient bottom to top, without a flip,
            so it stays pixel-snapped and its shadow points down. */}
        <span
          class={[
            'border-solid bg-linear-to-t from-[43.837%]',
            'border-line/50 from-switch-chip-from to-switch-chip-to',
            'group-data-checked/switch:border-accent-fill group-data-checked/switch:from-switch-chip-on-from group-data-checked/switch:to-switch-chip-on-to',
            size().chip,
            size().chipRadius[shape()],
          ]}
        />
      </SwitchThumb>
    </Root>
  );
  return (
    <Show when={label()} fallback={control()}>
      <label
        class={[
          'inline-flex cursor-pointer items-center gap-2 select-none has-data-disabled:cursor-not-allowed',
          props.class,
        ]}
      >
        {control()}
        <span class="text-body-medium text-fg">{label()}</span>
      </label>
    </Show>
  );
}
