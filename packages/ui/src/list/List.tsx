// A list of rows on a page, such as schedules or artifacts: the white card
// BoardUI sets its rows on, with a hairline edge and a contact shadow, split
// by hairlines, and a grey note under it. Plain classes, since a row can be
// a link, a button, or a list item, and there's no behavior to wrap.
//
// Departure: BoardUI has no list component in its free tier; this is its
// card recipe at the radius of a menu.

/** The card that holds the rows. */
export const listClass =
  'flex flex-col divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-raised';

/** A row of the list; add `items-*`, and `hover:bg-hover` on a link. */
export const rowClass = 'flex min-w-0 gap-3 px-3.5 py-3';

/** A small grey line under the list: when times fire, where files live. */
export const noteClass = 'px-1 text-caption-1-regular text-muted';
