// BoardUI's button and icon button (https://www.boardui.com/components/button,
// https://www.boardui.com/components/icon-button, MIT): a blue primary, a
// white secondary with a hairline border, a tinted soft one, and a red
// danger, in BoardUI's three sizes, shrinking a little when pressed. The
// behavior is UI SDK's Button: a Promise from `onClick` keeps it pending,
// busy for screen readers, and deaf to presses.
//
// Departures: BoardUI's `ghost` is the tinted button, called `soft` here as
// in the app, and our `ghost` is the app's transparent one for toolbars and
// rows, which BoardUI doesn't have. BoardUI has no busy state, so a pending
// or `loading` button swaps its icon for the spinner, or makes its label
// shine when it has no icon. Bica adds `compact`, a 28px size for toolbars and
// rows; 44px heights on touch screens; `round`, a pill; and `square` buttons
// that hold any icon, in any variant, named by their `title`.
import type { JSX } from '@solidjs/web';
import { Button as Root } from '@ui-sdk/solid/button';
import { children, omit, Show } from 'solid-js';

import type { Icon } from '../icons/icons';
import { SpinnerGlyph } from '../spinner/Spinner';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'soft'
  | 'ghost'
  | 'danger';
/** BoardUI's names: 24, 32, and 36px, plus Bica's 28px `compact`. */
export type ButtonSize = 'xs' | 'compact' | 'small' | 'medium';

// The faces are BoardUI's gradient utilities in theme.css; these are the
// text and shadow that go with them.
const FILLED_DISABLED =
  'disabled:shadow-none aria-disabled:not-aria-busy:shadow-none';

const VARIANT: Record<ButtonVariant, string> = {
  primary: `bg-button-primary text-on-fill shadow-control disabled:text-on-fill-disabled aria-disabled:not-aria-busy:text-on-fill-disabled ${FILLED_DISABLED}`,
  danger: `bg-button-danger text-on-fill shadow-control disabled:text-on-danger-disabled aria-disabled:not-aria-busy:text-on-danger-disabled ${FILLED_DISABLED}`,
  secondary:
    'border border-line bg-surface text-fg shadow-control hover:border-line-strong hover:bg-hover active:border-line-active active:bg-active disabled:border-line disabled:bg-disabled disabled:text-faint disabled:shadow-none aria-disabled:not-aria-busy:border-line aria-disabled:not-aria-busy:bg-disabled aria-disabled:not-aria-busy:text-faint aria-disabled:not-aria-busy:shadow-none',
  soft: 'bg-tint text-accent-ink hover:bg-tint-hover active:bg-tint-active disabled:bg-tint-disabled disabled:text-tint-ink-disabled aria-disabled:not-aria-busy:bg-tint-disabled aria-disabled:not-aria-busy:text-tint-ink-disabled',
  ghost:
    'text-muted hover:bg-hover hover:text-fg active:bg-active disabled:bg-transparent disabled:text-faint',
};

// Heights step up to 44px hit areas on touch screens.
const SIZE: Record<ButtonSize, string> = {
  medium: 'h-9 rounded-card text-body-medium touch:h-11 [&_svg]:size-5',
  small: 'h-8 rounded-lg text-body-medium touch:h-11 [&_svg]:size-[18px]',
  compact: 'h-7 rounded-lg text-body-2-medium touch:h-10 [&_svg]:size-4',
  xs: 'h-6 rounded-sm text-caption-1-semibold touch:h-9 [&_svg]:size-3.5',
};

const PADDING: Record<ButtonSize, string> = {
  medium: 'p-2',
  small: 'px-2 py-1.5',
  compact: 'px-1.5',
  xs: 'px-2',
};

// Icon only: medium stays 36px through its padding around a 20px icon.
const SQUARE: Record<ButtonSize, string> = {
  medium: 'p-2 touch:size-11',
  small: 'size-8 touch:size-11',
  compact: 'size-7 touch:size-10',
  xs: 'size-6 touch:size-9',
};

// The label's own padding, which sits between the icons and the text.
const LABEL: Record<ButtonSize, string> = {
  medium: 'px-1',
  small: 'px-0.5',
  compact: 'px-0.5',
  xs: 'px-0.5',
};

const BASE =
  'relative inline-flex items-center justify-center overflow-hidden whitespace-nowrap font-ui select-none cursor-pointer button-press-motion outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed aria-busy:cursor-progress';

export type ButtonLook = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** A square for one icon. */
  square?: boolean;
  /** A pill, or a circle when square. */
  round?: boolean;
  /**
   * For `buttonClass()` on an element whose icon and text sit directly
   * inside it, with no label span: the gap takes the span's padding.
   */
  plain?: boolean;
};

// Between an icon and the text when there's no label span to pad it: the
// span's padding plus Button's 2px gap.
const GAP: Record<ButtonSize, string> = {
  medium: 'gap-1.5',
  small: 'gap-1',
  compact: 'gap-1',
  xs: 'gap-1',
};

/** A button's classes, for parts that render their own button, like a popover's trigger. */
export function buttonClass(look: ButtonLook = {}) {
  return `${faceClass(look)} ${look.plain ? GAP[look.size ?? 'medium'] : 'gap-0.5'}`;
}

function faceClass(look: Omit<ButtonLook, 'plain'>) {
  const size = look.size ?? 'medium';
  return [
    BASE,
    VARIANT[look.variant ?? 'primary'],
    SIZE[size],
    look.square ? SQUARE[size] : PADDING[size],
    look.round ? 'rounded-full' : '',
  ].join(' ');
}

/** The classes of the span around a button's label. */
export function buttonLabelClass(size: ButtonSize = 'medium') {
  return `inline-flex min-w-0 items-center justify-center has-[>svg]:gap-1 ${LABEL[size]}`;
}

type RootProps = Parameters<typeof Root>[0];

export type ButtonProps = Omit<RootProps, 'class' | 'children'> &
  ButtonLook & {
    /** Drawn before the label; it turns into the spinner while pending. */
    icon?: Icon;
    trailingIcon?: Icon;
    /** Busy with an action the app tracks: the spinner shows, and presses do nothing. */
    loading?: boolean;
    title?: string;
    class?: JSX.HTMLAttributes<HTMLButtonElement>['class'];
    children?: JSX.Element;
  };

// While loading, a press does nothing, without the faded look of disabled,
// and focus stays.
type Click = Parameters<NonNullable<Extract<RootProps['onClick'], Function>>>;
function guard(props: ButtonProps, e: Click[0], details: Click[1]) {
  if (props.loading) return e.preventDefault();
  const h = props.onClick;
  if (typeof h === 'function') return h(e, details);
  if (h) return h[0](h[1], e, details);
}

export function Button(props: ButtonProps) {
  const label = children(() => props.children);
  const rest = omit(
    props,
    'variant',
    'size',
    'square',
    'round',
    'icon',
    'trailingIcon',
    'loading',
    'class',
    'children',
    'onClick',
  );
  return (
    <Root
      {...rest}
      aria-label={
        props['aria-label'] ?? (props.square ? props.title : undefined)
      }
      aria-busy={props.loading ? 'true' : undefined}
      data-loading={props.loading ? '' : undefined}
      onClick={(e, details) => guard(props, e, details)}
      class={['group/button gap-0.5', faceClass(props), props.class]}
    >
      <Show when={props.icon}>
        {(LeadingIcon) => (
          <>
            {LeadingIcon()({
              class:
                'group-data-pending/button:hidden group-data-loading/button:hidden',
            })}
            <SpinnerGlyph
              size="sm"
              class="not-group-data-pending/button:not-group-data-loading/button:hidden"
            />
          </>
        )}
      </Show>
      <Show when={props.square && !props.icon}>
        <span class="contents group-data-pending/button:hidden group-data-loading/button:hidden">
          {label()}
        </span>
        <SpinnerGlyph
          size="sm"
          class="not-group-data-pending/button:not-group-data-loading/button:hidden"
        />
      </Show>
      <Show when={!props.square && label()}>
        <span
          class={[
            buttonLabelClass(props.size),
            // With no icon to turn into the spinner, the label shines: a
            // spinner would widen the button.
            {
              'group-data-pending/button:shine group-data-loading/button:shine':
                !props.icon,
            },
          ]}
        >
          {label()}
        </span>
      </Show>
      <Show when={!props.square && props.trailingIcon}>
        {(TrailingIcon) => <>{TrailingIcon()({})}</>}
      </Show>
    </Root>
  );
}

// BoardUI's icon button: always the white bordered look, 36 or 32px, and a
// fainter disabled state than the button's.
const ICON_BUTTON =
  'relative inline-flex shrink-0 items-center justify-center overflow-visible rounded-card border border-line bg-surface text-icon shadow-control select-none cursor-pointer transition-[background-color,border-color,box-shadow,color] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 hover:border-line-strong hover:bg-hover active:border-line-active active:bg-active disabled:cursor-not-allowed disabled:border-line disabled:bg-disabled disabled:text-icon-disabled disabled:opacity-60 disabled:shadow-none aria-disabled:cursor-not-allowed';

const ICON_BUTTON_SIZE = {
  medium: 'size-9 [&_svg]:size-5',
  small: 'size-8 [&_svg]:size-4',
};

/** A square button holding one icon, named by `aria-label`. */
export function IconButton(
  props: Omit<
    ButtonProps,
    'icon' | 'trailingIcon' | 'children' | 'square' | 'variant' | 'size'
  > & {
    icon: Icon;
    'aria-label': string;
    size?: 'small' | 'medium';
  },
) {
  const rest = omit(props, 'icon', 'size', 'class');
  return (
    <Root
      {...rest}
      class={[
        'group/button',
        ICON_BUTTON,
        ICON_BUTTON_SIZE[props.size ?? 'medium'],
        props.class,
      ]}
    >
      {props.icon({ class: 'group-data-pending/button:hidden' })}
      <SpinnerGlyph size="sm" class="not-group-data-pending/button:hidden" />
    </Root>
  );
}
