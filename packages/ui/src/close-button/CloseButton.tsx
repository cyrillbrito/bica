// BoardUI's close button (https://www.boardui.com/components/close-button,
// MIT): a grey circle holding a drawn x, for dismissing a dialog, a drawer,
// a toast, or the text in a field. Those close through their own UI SDK
// parts, so they take `closeButtonClass` and the `CloseGlyph`; CloseButton
// is the same look on UI SDK's Button, for anything else.
//
// The x is BoardUI's own drawing, not an icon, so it is copied as is.
import { Button } from '@ui-sdk/solid/button';
import { omit } from 'solid-js';

/** BoardUI's names: 16, 20, 24, and 32px circles. */
export type CloseButtonSize = '2xs' | 'xs' | 'sm' | 'md';

const CONTAINER: Record<CloseButtonSize, string> = {
  '2xs': 'size-4',
  xs: 'size-5',
  sm: 'size-6',
  md: 'size-8',
};

// The glyph's box, stroke, and inset, px, as BoardUI draws them.
const GLYPH: Record<
  CloseButtonSize,
  { size: number; stroke: number; inset: number }
> = {
  '2xs': { size: 6.8, stroke: 1.6, inset: 0.57 },
  xs: { size: 10.8, stroke: 2, inset: 2 },
  sm: { size: 12.6, stroke: 2, inset: 2 },
  md: { size: 16.2, stroke: 2.5, inset: 2 },
};

export function closeButtonClass(size: CloseButtonSize = 'xs') {
  return [
    'inline-flex shrink-0 items-center justify-center rounded-full bg-field text-icon-secondary select-none cursor-pointer outline-none transition-colors duration-150 hover:text-fg',
    'focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2',
    CONTAINER[size],
  ].join(' ');
}

/** The x inside, hidden from screen readers: the button's label names it. */
export function CloseGlyph(props: { size?: CloseButtonSize }) {
  const g = () => GLYPH[props.size ?? 'xs'];
  const far = () => g().size - g().inset;
  return (
    <svg
      width={g().size}
      height={g().size}
      viewBox={`0 0 ${g().size} ${g().size}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d={`M${g().inset} ${g().inset}L${far()} ${far()}`}
        stroke="currentColor"
        stroke-width={g().stroke}
        stroke-linecap="round"
      />
      <path
        d={`M${far()} ${g().inset}L${g().inset} ${far()}`}
        stroke="currentColor"
        stroke-width={g().stroke}
        stroke-linecap="round"
      />
    </svg>
  );
}

export function CloseButton(
  props: Omit<Parameters<typeof Button>[0], 'class' | 'children'> & {
    'aria-label': string;
    size?: CloseButtonSize;
    class?: string;
  },
) {
  const rest = omit(props, 'size', 'class');
  return (
    <Button {...rest} class={[closeButtonClass(props.size), props.class]}>
      <CloseGlyph size={props.size} />
    </Button>
  );
}
