// BoardUI's chip (https://www.boardui.com/components/chip, MIT), which it
// uses as the status label: a small 6px-round tag tinted in its color with
// darker text of the same hue, in three emphasis levels. BoardUI's own
// "badge" is its numeric counter; this is the chip under the name the app
// uses. It has no behavior, so it wraps nothing from UI SDK.
//
// Departure: an icon inside gets a 4px gap and 12px size, which BoardUI's
// chip, text only, doesn't define.
import type { JSX } from '@solidjs/web';

export type BadgeVariant = 'bold' | 'subtle' | 'caption';
export type BadgeColor =
  | 'orange'
  | 'lime'
  | 'rose'
  | 'yellow'
  | 'cyan'
  | 'blue'
  | 'purple'
  | 'neutral'
  | 'gray'
  | 'soft';

/** BoardUI's CHIP_COLORS: the tint and the text for each color. */
export const BADGE_COLORS: Record<BadgeColor, string> = {
  orange: 'bg-status-orange text-status-orange-ink',
  lime: 'bg-status-lime text-status-lime-ink',
  rose: 'bg-status-rose text-status-rose-ink',
  yellow: 'bg-status-yellow text-status-yellow-ink',
  cyan: 'bg-status-cyan text-status-cyan-ink',
  blue: 'bg-status-blue text-status-blue-ink',
  purple: 'bg-status-purple text-status-purple-ink',
  neutral: 'bg-field text-muted',
  gray: 'bg-panel text-fg',
  soft: 'bg-panel text-muted',
};

const VARIANT: Record<BadgeVariant, string> = {
  bold: 'py-0.5 text-body-medium',
  subtle: 'py-1 text-body-medium',
  caption: 'py-1 text-caption-1-medium',
};

/** A badge's classes, for a link or a button that looks like one. */
export function badgeClass(
  look: { variant?: BadgeVariant; color?: BadgeColor } = {},
) {
  return [
    'inline-flex items-center justify-center rounded-md px-1.5 whitespace-nowrap transition-[padding,font-size] duration-200 has-[>svg]:gap-1 [&>svg]:size-3',
    VARIANT[look.variant ?? 'bold'],
    BADGE_COLORS[look.color ?? 'neutral'],
  ].join(' ');
}

export function Badge(props: {
  variant?: BadgeVariant;
  color?: BadgeColor;
  class?: string;
  /** A tooltip, for a badge whose word needs a reason. */
  title?: string;
  children: JSX.Element;
}) {
  return (
    <span class={[badgeClass(props), props.class]} title={props.title}>
      {props.children}
    </span>
  );
}
