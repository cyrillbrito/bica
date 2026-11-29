// BoardUI's notification (https://www.boardui.com/components/notification,
// MIT) set flat in the page: its card, status circle, title, timestamp,
// description, small actions, and close button, as written, without the
// floating card's shadow. The card's classes and the status icons are
// shared with the toast, which floats the same card. UI SDK has no alert,
// so this wraps nothing from it.
//
// Departures: `warning` is ours, for UI SDK's warning toasts, tinted
// with the warn color. `dismissible` defaults to false, since an alert in
// the page usually stays, and closing is instant, without BoardUI's exit
// motion. An avatar instead of the icon isn't ported.
import { Dynamic, type JSX } from '@solidjs/web';
import { createSignal, For, Show } from 'solid-js';

import { Button, type ButtonVariant } from '../button/Button';
import { CloseButton } from '../close-button/CloseButton';
import {
  Notification3FillIcon,
  ErrorWarningFillIcon,
  CheckboxCircleFillIcon,
  InformationFillIcon,
  AlertFillIcon,
  type Icon,
} from '../icons/icons';

export type NotificationStatus =
  | 'neutral'
  | 'information'
  | 'success'
  | 'warning'
  | 'error';

/** The icon and its tinted circle for each status, shared with the toast. */
export const STATUS: Record<NotificationStatus, { icon: Icon; class: string }> =
  {
    neutral: { icon: Notification3FillIcon, class: 'bg-field text-muted' },
    information: {
      icon: InformationFillIcon,
      class: 'bg-notice-info text-notice-info-ink',
    },
    success: {
      icon: CheckboxCircleFillIcon,
      class: 'bg-notice-success text-notice-success-ink',
    },
    warning: { icon: AlertFillIcon, class: 'bg-warn/15 text-warn-ink' },
    error: {
      icon: ErrorWarningFillIcon,
      class: 'bg-notice-error text-notice-error-ink',
    },
  };

/** BoardUI's notification parts, shared with the toast. */
export const NOTIFICATION = {
  card: 'relative flex w-full items-start gap-3 overflow-hidden p-4 pe-11 rounded-sheet border border-line bg-surface',
  visual:
    'relative flex size-10 shrink-0 items-center justify-center rounded-full',
  icon: 'size-5',
  content: 'flex min-w-0 flex-1 flex-col gap-1',
  header: 'flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5',
  title: 'text-body-medium text-fg',
  timestamp: 'text-body-regular text-faint',
  description: 'text-body-regular text-muted',
  actions: 'mt-1.5 flex flex-wrap items-center gap-2',
  close: 'absolute top-3 end-3',
};

export type NotificationAction = {
  label: JSX.Element;
  onClick?: () => unknown;
  variant?: ButtonVariant;
};

/** BoardUI's action row: small buttons, the first secondary, the rest primary. */
export function NotificationActions(props: { actions: NotificationAction[] }) {
  return (
    <div class={NOTIFICATION.actions}>
      <For each={props.actions}>
        {(action, index) => (
          <Button
            size="small"
            variant={
              action.variant ?? (index() === 0 ? 'secondary' : 'primary')
            }
            onClick={() => action.onClick?.()}
          >
            {action.label}
          </Button>
        )}
      </For>
    </div>
  );
}

export function Alert(props: {
  status?: NotificationStatus;
  title: JSX.Element;
  description?: JSX.Element;
  timestamp?: JSX.Element;
  /** Replaces the status's icon. */
  icon?: Icon;
  /** Small buttons under the text. */
  actions?: NotificationAction[];
  /** Show the close button. */
  dismissible?: boolean;
  closeLabel?: string;
  onDismiss?: () => void;
  class?: string;
}) {
  const [dismissed, setDismissed] = createSignal(false);
  const status = () => STATUS[props.status ?? 'neutral'];
  return (
    <Show when={!dismissed()}>
      <div
        role={props.status === 'error' ? 'alert' : 'status'}
        class={[NOTIFICATION.card, props.class]}
      >
        <span class={[NOTIFICATION.visual, status().class]}>
          <Dynamic
            component={props.icon ?? status().icon}
            class={NOTIFICATION.icon}
          />
        </span>
        <div class={NOTIFICATION.content}>
          <div class={NOTIFICATION.header}>
            <p class={NOTIFICATION.title}>{props.title}</p>
            <Show when={props.timestamp}>
              <span class={NOTIFICATION.timestamp}>{props.timestamp}</span>
            </Show>
          </div>
          <Show when={props.description}>
            <p class={NOTIFICATION.description}>{props.description}</p>
          </Show>
          <Show when={props.actions?.length}>
            <NotificationActions actions={props.actions!} />
          </Show>
        </div>
        <Show when={props.dismissible}>
          <CloseButton
            size="xs"
            aria-label={props.closeLabel ?? 'Dismiss notification'}
            class={NOTIFICATION.close}
            onClick={() => {
              setDismissed(true);
              props.onDismiss?.();
            }}
          />
        </Show>
      </div>
    </Show>
  );
}
