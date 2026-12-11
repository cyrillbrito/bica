import { createEffect, onSettled, type Accessor } from 'solid-js';

// Within this of the end counts as "at the bottom" (fractional zoom offsets).
const SLACK = 4;

// Where each transcript was left, for the tab's lifetime. Absent is at the
// end. Measured from the top, so messages that land meanwhile don't move it.
const leftAt = new Map<string, number>();
// What the user does to scroll, as opposed to the content changing size.
const INPUT = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/**
 * Keeps a scroll container pinned to its end while the user is there, and
 * leaves it alone once they scroll up. Size changes, not data, drive it:
 * streamed text, late code highlighting, images loading, and the composer
 * growing all move the end. A fresh container starts at the bottom, before
 * the first paint (ResizeObserver runs between layout and paint).
 *
 * `key` names what is shown. Coming back to a key puts the view where it
 * was left: at the end, following, or at the same place.
 */
export function createStickToBottom(key: Accessor<string>) {
  let scroller: HTMLElement | undefined;
  let following = true;
  let lastTop = 0;
  let shown: string | undefined;
  // A place to return to, held while the content loads and grows until the
  // user scrolls themselves.
  let held: number | undefined;
  const hold = () => {
    if (held === undefined || !scroller) return;
    scroller.scrollTop = held;
    lastTop = scroller.scrollTop;
  };
  const release = () => (held = undefined);
  const remember = () => {
    if (shown === undefined || !scroller) return;
    if (following) leftAt.delete(shown);
    else leftAt.set(shown, scroller.scrollTop);
  };
  // Opening a tool call or thinking block is the user's own doing: the
  // view stays put rather than jumping to the end.
  let toggling = false;

  const distance = (el: HTMLElement) =>
    el.scrollHeight - el.scrollTop - el.clientHeight;

  // Before paint, so a streamed line shows in the frame it lands. A spring
  // here wrote scrollTop every frame, which WebKit takes as cancelling a
  // wheel or trackpad scroll, so the view wouldn't let go.
  const pin = () => {
    if (!scroller) return;
    scroller.scrollTop = scroller.scrollHeight;
    lastTop = scroller.scrollTop;
  };

  const onScroll = () => {
    const el = scroller!;
    if (held !== undefined) return;
    if (distance(el) <= SLACK) following = true;
    else if (el.scrollTop < lastTop) following = false;
    lastTop = el.scrollTop;
    remember();
  };

  // Lets go before the first scroll event: the next streamed line would pin
  // the view and cancel the wheel's smooth scroll first.
  const onWheel = (e: WheelEvent) => {
    if (e.deltaY >= 0 || !scroller) return;
    for (let n = e.target as Element | null; n && n !== scroller;) {
      // A box inside, such as the composer, that scrolls up itself.
      if (n.scrollTop > 0) return;
      n = n.parentElement;
    }
    following = false;
  };

  const onClick = (e: MouseEvent) => {
    if (!(e.target as Element).closest('summary')) return;
    toggling = true;
    // Normally used up by the resize it causes; this covers a toggle that
    // changes no size. (Not rAF: that runs before ResizeObserver.)
    setTimeout(() => (toggling = false), 100);
  };

  const onResize = () => {
    if (held !== undefined) return hold();
    if (toggling && scroller) {
      toggling = false;
      following = distance(scroller) <= SLACK;
      return;
    }
    if (following) pin();
  };
  // Made on first use: refs only run in the browser, the hook may not.
  let observer: ResizeObserver | undefined;
  const observe = (el: HTMLElement) =>
    (observer ??= new ResizeObserver(onResize)).observe(el);
  onSettled(() => () => observer?.disconnect());

  const follow = () => {
    release();
    following = true;
    pin();
    remember();
  };
  createEffect(
    key,
    (k) => {
      shown = k;
      const top = leftAt.get(k);
      if (top === undefined) return follow();
      following = false;
      held = top;
      hold();
    },
    { name: 'stickShown' },
  );

  return {
    scroller: (el: HTMLElement) => {
      scroller = el;
      el.addEventListener('scroll', onScroll, { passive: true });
      el.addEventListener('wheel', onWheel, { passive: true });
      el.addEventListener('click', onClick, true);
      for (const type of INPUT)
        el.addEventListener(type, release, { passive: true });
      observe(el);
    },
    /** Its content, whose growth moves the end. */
    content: (el: HTMLElement) => {
      observe(el);
    },
    /** Back to following, e.g. after sending. */
    follow,
  };
}
