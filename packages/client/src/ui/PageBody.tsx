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
