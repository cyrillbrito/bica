// BoardUI's spinner (https://www.boardui.com/components/spinner, MIT): an
// orbiting light for work of unknown length. The same arc at three scales,
// a crisp line with a rounded head, a tight glow, and a wide bloom, each on
// its own blur; the soft layers are shorter and turn a few degrees behind,
// so the sharp head leads. A faint track completes the circle, and it is all
// in `currentColor`. Reduced motion slows the orbit, since the motion is the
// message. The name and role are UI SDK's indeterminate progress bar.
//
// Departure: BoardUI's glyph defaults to the accent itself and lets a class
// override it through tailwind-merge, which this package doesn't use. Here
// the glyph takes the text color, so Button and Toast need no class, and
// `Spinner` adds the accent unless given a class.
import { Progress } from '@ui-sdk/solid/progress';
import { For, Show } from 'solid-js';

export type SpinnerSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

// Box and line width, px: BoardUI's 12, 16, 20, 24, and 32.
const SIZE: Record<SpinnerSize, { box: number; line: number }> = {
  xs: { box: 12, line: 1.5 },
  sm: { box: 16, line: 2 },
  md: { box: 20, line: 2 },
  lg: { box: 24, line: 2.5 },
  xl: { box: 32, line: 3 },
};

// Each layer of the light, softest first: ring width and blur as multiples
// of the line, then opacity, arc length, and how many degrees it trails.
const LAYERS = [
  { width: 4, blur: 1.6, opacity: 0.32, arc: 110, lag: 22 },
  { width: 2, blur: 0.6, opacity: 0.6, arc: 200, lag: 9 },
  { width: 1, blur: 0, opacity: 1, arc: 290, lag: 0 },
];

export interface SpinnerGlyphProps {
  /** 12, 16, 20 (default), 24, or 32px. */
  size?: SpinnerSize;
  /** Draws the faint full circle under the light. Default true. */
  track?: boolean;
  class?: string;
}

/** The light alone, in the text color and hidden from screen readers, for a control that already says it is busy. */
export function SpinnerGlyph(props: SpinnerGlyphProps) {
  const size = () => SIZE[props.size ?? 'md'];
  return (
    <span
      aria-hidden="true"
      class={['relative inline-flex shrink-0', props.class]}
      style={{ width: `${size().box}px`, height: `${size().box}px` }}
    >
      <Show when={props.track ?? true}>
        <span
          class="absolute inset-0 rounded-full border-current opacity-15"
          style={{ 'border-width': `${size().line}px` }}
        />
      </Show>
      <span class="absolute inset-0 animate-spin [animation-duration:900ms] motion-reduce:[animation-duration:2400ms]">
        <For each={LAYERS}>
          {(layer) => (
            <Arc
              box={size().box}
              line={size().line}
              width={size().line * layer.width}
              blur={size().line * layer.blur}
              opacity={layer.opacity}
              arc={layer.arc}
              lag={layer.lag}
            />
          )}
        </For>
        {/* The crisp line's rounded head, at the arc's leading end. */}
        <span
          class="absolute top-0 left-1/2 rounded-full bg-current"
          style={{
            width: `${size().line}px`,
            height: `${size().line}px`,
            translate: '-50% 0',
          }}
        />
      </span>
    </span>
  );
}

// One scale of the light: a conic arc masked to a ring, blurred by its
// wrapper, which grows to hold the ring and its blur so nothing clips.
function Arc(props: {
  box: number;
  line: number;
  width: number;
  blur: number;
  opacity: number;
  arc: number;
  lag: number;
}) {
  const center = () => props.box / 2 - props.line / 2;
  const inner = () => center() - props.width / 2;
  const outer = () => center() + props.width / 2;
  const bleed = () => Math.max(0, outer() + props.blur * 2 - props.box / 2);
  const ring = () =>
    `radial-gradient(circle, transparent ${inner()}px, #000 ${inner() + 0.5}px, #000 ${outer() - 0.5}px, transparent ${outer()}px)`;
  return (
    <span
      aria-hidden="true"
      class="absolute"
      style={{
        inset: `${-bleed()}px`,
        filter: props.blur > 0 ? `blur(${props.blur}px)` : undefined,
        opacity: props.opacity,
        rotate: `${-props.lag}deg`,
      }}
    >
      <span
        class="absolute inset-0"
        style={{
          background: `conic-gradient(transparent ${360 - props.arc}deg, currentColor 360deg)`,
          'mask-image': ring(),
          '-webkit-mask-image': ring(),
        }}
      />
    </span>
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
    <SpinnerGlyph
      size={props.size}
      track={props.track}
      class={props.class ?? 'text-accent'}
    />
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
