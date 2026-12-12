// BoardUI's counter (https://www.boardui.com/components/badge, MIT): the
// small pill for a count or an age at the end of a sidebar row, 12px
// semibold on a 4px corner. `neutral` is grey, `primary` is blue with white
// text, for a count on a picked row. BoardUI called it Badge until late
// 2026; here `Badge` is the chip, so this keeps BoardUI's new name. It has
// no behavior, so it wraps nothing from UI SDK.
import type { JSX } from '@solidjs/web';

export type CounterColor = 'primary' | 'neutral';

const COLOR: Record<CounterColor, string> = {
  primary: 'bg-counter text-on-fill',
  neutral: 'bg-field text-muted',
};

/** A counter's classes, for an element that can't be a `Counter`. */
export function counterClass(color: CounterColor = 'neutral') {
  return `inline-flex items-center justify-center rounded-sm px-1 py-px text-caption-1-semibold tracking-normal whitespace-nowrap ${COLOR[color]}`;
}

export function Counter(props: {
  color?: CounterColor;
  class?: string;
  title?: string;
  children: JSX.Element;
}) {
  return (
    <span class={[counterClass(props.color), props.class]} title={props.title}>
      {props.children}
    </span>
  );
}
