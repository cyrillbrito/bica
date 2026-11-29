// BoardUI's kbd (https://www.boardui.com/components/kbd, MIT): a key hint in
// 12/16 semibold on a fully rounded grey pill, px 4 and py 2. It has no
// behavior, so it wraps nothing from UI SDK.
//
// Departure: touch screens have no keys, so it hides there.
import type { JSX } from '@solidjs/web';

/** The pill's classes. `subtle` is BoardUI's lighter pill for white surfaces, like a tooltip or menu. */
export function kbdClass(subtle?: boolean) {
  return [
    'inline-flex items-center justify-center rounded-full px-1 py-0.5 font-ui text-caption-1-semibold tracking-normal whitespace-nowrap text-kbd-ink touch:hidden',
    subtle ? 'bg-kbd-subtle' : 'bg-kbd',
  ].join(' ');
}

export function Kbd(props: {
  class?: string;
  subtle?: boolean;
  children: JSX.Element;
}) {
  return (
    <kbd class={[kbdClass(props.subtle), props.class]}>{props.children}</kbd>
  );
}
