// Bica's spinner, in place of BoardUI's orbiting light
// (https://www.boardui.com/components/spinner, MIT): eight rays lit one
// after another, so it turns without rotating (affectUI's Thinking Loader).
// It is all in `currentColor`, and it stays on under reduced motion, since
// it says work is happening. The name and role are UI SDK's indeterminate
// progress bar, as BoardUI's.
//
// Departures: the glyph is Bica's eight rays, not BoardUI's arc, so there's
// no track. It takes the text color, so Button and Toast need no class, and
// `Spinner` adds the accent unless given a class. A parent's `[&_svg]:size-*`
// sizes it like an icon.
import type { JSX } from '@solidjs/web';
import { Progress } from '@ui-sdk/solid/progress';
import { For, Show } from 'solid-js';

export type SpinnerSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

// BoardUI's boxes: 12, 16, 20, 24, and 32px.
const SIZE: Record<SpinnerSize, string> = {
  xs: 'size-3',
  sm: 'size-4',
  md: 'size-5',
  lg: 'size-6',
  xl: 'size-8',
};

const RAYS = [0, 1, 2, 3, 4, 5, 6, 7];

export interface SpinnerGlyphProps {
  /** 12, 16, 20 (default), 24, or 32px. */
  size?: SpinnerSize;
  class?: JSX.HTMLAttributes<SVGSVGElement>['class'];
}

/** The rays alone, in the text color and hidden from screen readers, for a control that already says it is busy. */
export function SpinnerGlyph(props: SpinnerGlyphProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      data-spinner=""
      class={['shrink-0 stroke-current', SIZE[props.size ?? 'md'], props.class]}
    >
      <For each={RAYS}>
        {(i) => (
          <line
            x1="8"
            y1="1.75"
            x2="8"
            y2="4.75"
            stroke-width="1.6"
            stroke-linecap="round"
            transform={`rotate(${i * 45} 8 8)`}
            class="animate-ray opacity-20"
            style={{ 'animation-delay': `${(i - 8) * 100}ms` }}
          />
        )}
      </For>
    </svg>
  );
}

/** Work of unknown length, announced as "Loading" unless `aria-label` says more. */
export function Spinner(
  props: SpinnerGlyphProps & {
    'aria-label'?: string;
    /** Hides it from assistive technology when a parent already announces the wait. */
    'aria-hidden'?: boolean;
  },
) {
  const glyph = () => (
    <SpinnerGlyph size={props.size} class={props.class ?? 'text-accent'} />
  );
  return (
    <Show when={!props['aria-hidden']} fallback={glyph()}>
      <Progress
        value={null}
        aria-label={props['aria-label'] ?? 'Loading'}
        class="inline-flex shrink-0"
      >
        {glyph()}
      </Progress>
    </Show>
  );
}
