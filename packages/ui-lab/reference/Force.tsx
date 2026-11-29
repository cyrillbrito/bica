// Forces a state on BoardUI's component inside: data-force for its CSS
// variants (app.css), and the pointer or keyboard events React Aria listens
// for, so its JS states (isHovered, isPressed, isFocusVisible) turn on too.
import { useLayoutEffect, useRef, type ReactNode } from 'react';

type State = 'hover' | 'active' | 'focus';
// React Aria ends a hover or a press when another pointer event reaches the
// document, so document and window listeners skip forced events, and
// several components stay hovered or pressed at once.
const forced = new WeakSet<Event>();
for (const target of [Document.prototype, Window.prototype]) {
  const add = target.addEventListener;
  const wrapped = new WeakMap<object, EventListener>();
  target.addEventListener = function (type: string, fn: any, opts?: any) {
    if (!/^pointer/.test(type) || !fn) return add.call(this, type, fn, opts);
    let w = wrapped.get(fn);
    if (!w) {
      w = function (this: unknown, e: Event) {
        if (forced.has(e)) return;
        return typeof fn === 'function' ? fn.call(this, e) : fn.handleEvent(e);
      };
      wrapped.set(fn, w);
    }
    return add.call(this, type, w, opts);
  };
  const remove = target.removeEventListener;
  target.removeEventListener = function (type: string, fn: any, opts?: any) {
    return remove.call(this, type, (fn && wrapped.get(fn)) ?? fn, opts);
  };
}
function send(el: Element, e: Event) {
  forced.add(e);
  el.dispatchEvent(e);
}
const FOCUSABLE = 'input, button, textarea, select, [tabindex], a[href]';

export function Force({
  state,
  children,
  target,
}: {
  state: `${State}` | `${State} ${State}`;
  children: ReactNode;
  target?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const wrap = ref.current!;
    const el = (
      target ? wrap.querySelector(target) : wrap.firstElementChild
    ) as HTMLElement;
    const timer = setTimeout(() => {
      const opts = {
        bubbles: true,
        pointerType: 'mouse',
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
      } as const;
      if (state.includes('hover')) {
        send(el, new PointerEvent('pointerover', opts));
        send(el, new PointerEvent('pointerenter', { ...opts, bubbles: false }));
      }
      if (state.includes('active'))
        send(el, new PointerEvent('pointerdown', opts));
      if (state.includes('focus')) {
        document.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }),
        );
        const f = el.matches(FOCUSABLE)
          ? el
          : el.querySelector<HTMLElement>(FOCUSABLE);
        f?.focus();
      }
    }, 50);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div ref={ref} data-force={state} className="contents">
      {children}
    </div>
  );
}
