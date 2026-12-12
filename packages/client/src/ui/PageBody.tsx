import type { JSX } from '@solidjs/web';

/**
 * The scrolling column of a page that isn't a session, such as Schedules:
 * its header, then its lists, centred like the transcript.
 */
export default function PageBody(props: { children: JSX.Element }) {
  return (
    <div class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
      <div class="chat-column flex flex-col gap-6 pt-6 pb-[max(--spacing(8),env(safe-area-inset-bottom))] md:pt-10">
        {props.children}
      </div>
    </div>
  );
}

/** A list on a page: rows in a hairline card, split by hairlines. */
export const listClass =
  'flex flex-col divide-y divide-line overflow-hidden rounded-card border border-line';

/** A row of a `listClass` list, with its own `items-*`; links add `hover:bg-hover`. */
export const rowClass = 'flex min-w-0 gap-3 px-4 py-3';

/** A small muted line under a list: when times fire, where files live. */
export const noteClass = 'px-1 text-caption-1-regular text-muted';
