// What to compare in a story. stories/<folder>/<component>.parts.ts exports
// a default record of these, keyed by story slug or by component (the
// slug's first word); the longest key that is the slug or a prefix of it
// wins. Without one, a story is still compared by everything that paints
// and by its accessibility tree.
import type { Page } from 'playwright';

import type { Side, Size } from './types.ts';

export type Sides = { ref: string; ours: string };

export type PartMap = {
  /** The repeated units on each side, paired by order. */
  item: Sides;
  /** Where to look for items, when not inside the story (a popup on <body>). */
  scope?: Sides;
  /**
   * Selectors inside an item (`:scope` is the item itself); the first
   * visible match is compared. A `text` part, the item's first line of
   * text, is always added.
   */
  parts?: Record<string, Sides>;
  /** Parts whose type (size, line height, weight, tracking) and color are compared too. */
  typed?: string[];
  /** Run on each side after load, to open or press something. */
  act?: (page: Page, side: Side) => Promise<void>;
  /** Screen sizes to compare at. Default: desktop. */
  sizes?: Size[];
  /**
   * Differences kept on purpose, each with its reason. A key is a pattern
   * over a difference's id, as the parity file prints it, such as
   * `dark-desktop [2] box.radius` or `aria + button "Close"`. `*`
   * matches anything, and the theme and size, and the item number, may be
   * left out: `box.radius` covers every item in every theme.
   */
  accept?: Record<string, string>;
};

export type Parts = Record<string, PartMap>;

/** The key in `all` that applies to a story, if any. */
export function partsKey(all: Parts, slug: string): string | undefined {
  return Object.keys(all)
    .filter((k) => slug === k || slug.startsWith(`${k}-`))
    .sort((a, b) => b.length - a.length)[0];
}
