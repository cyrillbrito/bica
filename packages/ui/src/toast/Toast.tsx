// BoardUI's toast (https://www.boardui.com/components/toast, MIT): its
// notification cards in a column at a corner, 400px wide, three at once,
// newest at the bottom, each with a status circle, a title and a grey line,
// small actions, a close button, and a 3px countdown along the bottom edge.
// They rise in with a blur and sink out faster. The behavior is UI SDK's
// toast: `toast()` from anywhere, announcements once each, timers that
// pause on hover and focus, swipe to dismiss, F6 to reach them, and a
// loading toast a promise updates.
//
// Departures: UI SDK's toast has one `action` and a `cancel`, not a list;
// the cancel button takes BoardUI's first, secondary place and the action
// turns primary beside it. BoardUI has no loading toast, so one shows the
// spinner in the neutral circle. The default duration is set on
// `createToaster`, not on the Toaster, and `position` takes only the
// writing-direction names, not left and right. The countdown pauses with
// the stack's hover and focus, not while the window is in the background,
// and the stack doesn't spring as a toast leaves.
import { Dynamic } from '@solidjs/web';
import {
  createToaster,
  toast,
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  ToastRegion,
  ToastTitle,
} from '@ui-sdk/solid/toast';
import { Show } from 'solid-js';

import { NOTIFICATION, STATUS, type NotificationStatus } from '../alert/Alert';
import { buttonClass, buttonLabelClass } from '../button/Button';
import { CloseGlyph, closeButtonClass } from '../close-button/CloseButton';
import { SpinnerGlyph } from '../spinner/Spinner';

export { createToaster, toast };

export type ToastPosition =
  | 'top-start'
  | 'top-center'
  | 'top-end'
  | 'bottom-start'
  | 'bottom-center'
  | 'bottom-end';

// UI SDK's toast types, by BoardUI's status.
const STATUS_OF: Record<string, NotificationStatus> = {
  default: 'neutral',
  loading: 'neutral',
  info: 'information',
  success: 'success',
  warning: 'warning',
  error: 'error',
};

/** Where toasts show. Place one near the app's root. */
export function Toaster(props: {
  /** Edge or corner the stack sits at. Default `bottom-end`. */
  position?: ToastPosition;
  /** How many show at once; the rest wait. Default 3. */
  limit?: number;
  /** A queue of its own, from `createToaster()`; the shared `toast` by default. */
  toaster?: Parameters<typeof ToastRegion>[0]['toaster'];
  'aria-label'?: string;
  /** Each close button's name. */
  closeLabel?: string;
}) {
  const position = () => props.position ?? 'bottom-end';
  return (
    <ToastRegion
      side={position().startsWith('top') ? 'top' : 'bottom'}
      align={position().split('-')[1] as 'start' | 'center' | 'end'}
      toaster={props.toaster}
      maxVisible={props.limit ?? 3}
      aria-label={props['aria-label']}
      class={[
        'fixed inset-auto m-0 w-[min(400px,calc(100vw-24px))] overflow-visible border-0 bg-transparent p-0',
        'data-[side=bottom]:bottom-3 data-[side=top]:top-3 data-[align=end]:end-3 data-[align=start]:start-3 data-[align=center]:left-1/2 data-[align=center]:-translate-x-1/2',
        'sm:data-[side=bottom]:bottom-6 sm:data-[side=top]:top-6 sm:data-[align=end]:end-6 sm:data-[align=start]:start-6',
        // UI SDK lists the newest first; BoardUI shows it last.
        '[&>[data-slot=toast-list]]:m-0 [&>[data-slot=toast-list]]:flex [&>[data-slot=toast-list]]:list-none [&>[data-slot=toast-list]]:flex-col-reverse [&>[data-slot=toast-list]]:gap-3 [&>[data-slot=toast-list]]:p-0',
      ]}
    >
      {(data) => {
        const status = () =>
          STATUS[STATUS_OF[data.type ?? 'default'] ?? 'neutral'];
        const timed = () =>
          data.type !== 'loading' &&
          Number.isFinite(data.duration) &&
          data.duration > 0;
        return (
          <Toast
            class={[
              'group/toast',
              NOTIFICATION.card,
              'shadow-menu select-none',
              'translate-x-[var(--toast-swipe-x,0px)] translate-y-[var(--toast-swipe-y,0px)] data-swiping:transition-none',
              'transition-[opacity,translate,scale,filter] duration-250 ease-out data-ending-style:duration-180',
              'data-starting-style:opacity-0 motion-safe:data-starting-style:translate-y-3 motion-safe:data-starting-style:scale-97 motion-safe:data-starting-style:blur-xs',
              'data-ending-style:opacity-0 motion-safe:data-ending-style:translate-y-2 motion-safe:data-ending-style:scale-96 motion-safe:data-ending-style:blur-[3px]',
            ]}
          >
            <span class={[NOTIFICATION.visual, status().class]}>
              <Show
                when={data.type !== 'loading'}
                fallback={<SpinnerGlyph size="md" />}
              >
                <Dynamic component={status().icon} class={NOTIFICATION.icon} />
              </Show>
            </span>
            <div class={NOTIFICATION.content}>
              <div class={NOTIFICATION.header}>
                <ToastTitle class={NOTIFICATION.title} />
              </div>
              <Show when={data.description}>
                <ToastDescription class={NOTIFICATION.description} />
              </Show>
              <Show when={data.action || data.cancel}>
                <div class={NOTIFICATION.actions}>
                  <Show when={data.cancel}>
                    {(cancel) => (
                      <ToastClose
                        action={cancel().onCancel}
                        class={buttonClass({
                          size: 'small',
                          variant: 'secondary',
                        })}
                      >
                        <span class={buttonLabelClass('small')}>
                          {cancel().label}
                        </span>
                      </ToastClose>
                    )}
                  </Show>
                  <Show when={data.action}>
                    {(action) => (
                      <ToastAction
                        class={buttonClass({
                          size: 'small',
                          variant: data.cancel ? 'primary' : 'secondary',
                        })}
                      >
                        <span class={buttonLabelClass('small')}>
                          {action().label}
                        </span>
                      </ToastAction>
                    )}
                  </Show>
                </div>
              </Show>
            </div>
            <Show when={data.dismissible !== false}>
              <ToastClose
                aria-label={props.closeLabel ?? 'Dismiss notification'}
                class={[NOTIFICATION.close, closeButtonClass('xs')]}
              >
                <CloseGlyph size="xs" />
              </ToastClose>
            </Show>
            <Show when={timed()}>
              <span
                aria-hidden="true"
                class="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-accent-fill animate-countdown group-data-expanded/toast:[animation-play-state:paused] rtl:origin-right"
                style={{ 'animation-duration': `${data.duration}ms` }}
              />
            </Show>
          </Toast>
        );
      }}
    </ToastRegion>
  );
}
