// What runs inside each page, BoardUI's and ours, through Playwright's
// `page.evaluate`. Each function is sent as source, so it uses nothing from
// outside its own body.
import type { PartMap } from './parts.ts';
import type { Side } from './types.ts';

export type Values = Record<string, string | number>;
/** Per item, per part (`item`, `text`, or a name from parts.ts), its values. */
export type Items = Record<string, Values>[];
/** Something visible that paints: a filled or bordered box, a run of text, or an icon. */
export type Paint = {
  kind: 'box' | 'text' | 'icon';
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  values: Values;
};
export type Measured = { items: Items; paint: Paint[] };

export function collect({
  config,
  side,
}: {
  config: Omit<PartMap, 'act'> | undefined;
  side: Side;
}): Measured {
  const canvas = document
    .createElement('canvas')
    .getContext('2d', { willReadFrequently: true })!;
  function rgba(c: string) {
    if (!c || c === 'none') return c;
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = '#000';
    canvas.fillStyle = c;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return a === 0
      ? 'transparent'
      : `rgba(${r},${g},${b},${+(a / 255).toFixed(2)})`;
  }
  const colorFn =
    /(?:rgba?|oklch|oklab|lab|lch|color|hsla?)\([^()]*(?:\([^()]*\)[^()]*)*\)|#[0-9a-f]{3,8}\b/gi;
  const norm = (v: string) =>
    v
      .replace(colorFn, (m) => rgba(m))
      .replace(/transparent 0px 0px 0px 0px(, )?/g, '')
      // Tailwind writes gradients in oklab; BoardUI's and ours may not.
      .replace(/\(in oklab, /g, '(')
      .replace(/ in oklab,/g, ',')
      .replace(/, $/, '') || 'none';
  const round = (n: number) => +n.toFixed(2);
  // Opacity multiplies down the tree, so a disabled wrapper and a disabled
  // control look the same.
  const opacity = (el: Element) => {
    let o = 1;
    for (let e: Element | null = el; e; e = e.parentElement)
      o *= +getComputedStyle(e).opacity;
    return round(o);
  };
  const boxValues = (s: CSSStyleDeclaration): Values => ({
    padding: s.padding,
    gap: s.gap,
    border: `${s.borderTopWidth} ${s.borderRightWidth} ${s.borderBottomWidth} ${s.borderLeftWidth}`,
    borderColor: parseFloat(s.borderTopWidth) ? rgba(s.borderTopColor) : '-',
    radius: s.borderRadius,
    bg: rgba(s.backgroundColor),
    bgImage: norm(s.backgroundImage),
    shadow: norm(s.boxShadow),
    outline:
      s.outlineStyle === 'none'
        ? 'none'
        : `${s.outlineWidth} ${rgba(s.outlineColor)} +${s.outlineOffset}`,
  });
  const typeValues = (s: CSSStyleDeclaration): Values => ({
    fontSize: s.fontSize,
    lineHeight: s.lineHeight,
    weight: s.fontWeight,
    tracking: s.letterSpacing,
    color: rgba(s.color),
  });
  const ink = (el: Element) => {
    const shape =
      el instanceof SVGSVGElement
        ? (el.querySelector('path, circle, rect, line, polyline, polygon') ??
          el)
        : el;
    const s = getComputedStyle(shape);
    return s.stroke !== 'none' && s.stroke ? rgba(s.stroke) : rgba(s.fill);
  };

  const root = document.querySelector(
    '#app > div > :first-child',
  ) as HTMLElement;
  const claimed = new Set<Element>();

  // The parts named in parts.ts, item by item, with offsets from the item.
  const scope = config?.scope?.[side]
    ? (document.querySelector(config.scope[side]) ?? document.body)
    : root;
  const found = config
    ? [...scope.querySelectorAll<HTMLElement>(config.item[side])]
    : [root];
  const items = found.map((item) => {
    const base = item.getBoundingClientRect();
    const out: Record<string, Values> = {};
    const add = (name: string, el: Element | null, rect?: DOMRect) => {
      if (!el) return;
      claimed.add(el);
      const r = rect ?? el.getBoundingClientRect();
      const s = getComputedStyle(el);
      out[name] = {
        x: round(r.left - base.left),
        y: round(r.top - base.top),
        w: round(r.width),
        h: round(r.height),
        ...(rect ? {} : { ...boxValues(s), opacity: opacity(el) }),
        ...(name === 'text' || config?.typed?.includes(name)
          ? typeValues(s)
          : {}),
        ...(el instanceof SVGElement ? { ink: ink(el) } : {}),
      };
    };
    add('item', item);
    for (const [name, sel] of Object.entries(config?.parts ?? {})) {
      const q = sel[side];
      add(
        name,
        q === ':scope'
          ? item
          : ([...item.querySelectorAll(q)].find(
              (e) => e.getClientRects().length,
            ) ?? null),
      );
    }
    // The first line of text, from its glyph box: where a label really sits.
    const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) =>
        n.textContent!.trim() && n.parentElement!.getClientRects().length
          ? 1
          : 3,
    });
    const text = walker.nextNode();
    if (text) {
      const range = document.createRange();
      range.selectNodeContents(text);
      const line = range.getClientRects()[0];
      if (line) add('text', text.parentElement, line);
    }
    return out;
  });

  // Everything else that paints, so nothing parts.ts leaves out goes
  // unmeasured. Boxes, text runs, and icons are kept apart, since BoardUI
  // and UI SDK often split them across different elements.
  const skip = new Set([
    document.documentElement,
    document.body,
    document.getElementById('app'),
    document.querySelector('#app > div'),
  ]);
  // Visible to the browser, and not clipped away the way a visually hidden
  // input or label is.
  const shown = (el: Element) => {
    if (
      !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
      return false;
    for (let e: Element | null = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.clipPath === 'inset(50%)' || s.clip === 'rect(0px, 0px, 0px, 0px)')
        return false;
    }
    return true;
  };
  const nameOf = (el: Element) => {
    const slot = el.getAttribute('data-slot');
    const role = el.getAttribute('role');
    const own =
      el.getAttribute('aria-label') ??
      [...el.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent!.trim())
        .join(' ')
        .trim();
    return `${el.tagName.toLowerCase()}${slot ? `[${slot}]` : role ? `[${role}]` : ''}${own ? ` "${own.slice(0, 24)}"` : ''}`;
  };
  const paint: Paint[] = [];
  const push = (
    kind: Paint['kind'],
    label: string,
    r: DOMRect,
    values: Values,
  ) =>
    paint.push({
      kind,
      label,
      x: round(r.left),
      y: round(r.top),
      w: round(r.width),
      h: round(r.height),
      values,
    });
  for (const el of document.body.querySelectorAll('*')) {
    if (
      skip.has(el) ||
      claimed.has(el) ||
      (el.closest('[aria-live]:not([role=alert])') &&
        !el.closest('[role=region]')) ||
      (el.closest('svg') && el.closest('svg') !== el) ||
      !shown(el)
    )
      continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 && r.height < 2) continue;
    const s = getComputedStyle(el);
    if (el instanceof SVGSVGElement) {
      if (!el.querySelector('path, circle, rect, line, polyline, polygon'))
        continue;
      const parent = el.parentElement ? nameOf(el.parentElement) : '';
      push('icon', `icon in ${parent}`, r, {
        ink: ink(el),
        opacity: opacity(el),
      });
      continue;
    }
    const box = boxValues(s);
    if (
      box.bg !== 'transparent' ||
      box.bgImage !== 'none' ||
      box.borderColor !== '-' ||
      box.shadow !== 'none' ||
      box.outline !== 'none'
    )
      push('box', nameOf(el), r, { ...box, opacity: opacity(el) });
    for (const node of el.childNodes) {
      if (node.nodeType !== 3 || !node.textContent!.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const line = range.getClientRects()[0];
      if (!line) continue;
      push('text', `text "${node.textContent!.trim().slice(0, 24)}"`, line, {
        ...typeValues(s),
        opacity: opacity(el),
      });
    }
  }
  return { items, paint };
}

/** The smallest rectangle around everything visible, to crop screenshots to. */
export function cropBox() {
  const skip = new Set([
    document.documentElement,
    document.body,
    document.getElementById('app'),
    document.querySelector('#app > div'),
  ]);
  let l = Infinity,
    t = Infinity,
    r = -Infinity,
    b = -Infinity;
  for (const el of document.body.querySelectorAll('*')) {
    if (
      skip.has(el) ||
      (el.closest('[aria-live]:not([role=alert])') &&
        !el.closest('[role=region]'))
    )
      continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0)
      continue;
    const box = el.getBoundingClientRect();
    if (box.width < 1 || box.height < 1 || box.right < 0 || box.bottom < 0)
      continue;
    if (box.width >= innerWidth && box.height >= innerHeight) continue;
    l = Math.min(l, box.left);
    t = Math.min(t, box.top);
    r = Math.max(r, box.right);
    b = Math.max(b, box.bottom);
  }
  return { l, t, r, b };
}
