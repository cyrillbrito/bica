// BoardUI's modal (https://www.boardui.com/components/modal, MIT): a panel
// over a page dimmed to black/70, a medium title in a 28px row with a 24px
// close button at its end, an optional icon circle above it, a grey
// description, a body that scrolls on its own under a soft top fade, and
// buttons at the bottom end, stacked on the phone. It fades and sharpens in
// from scale 0.85 and a 4px blur over 300ms on the iOS sheet curve, and
// plays it back on close. The behavior is UI SDK's Dialog: modal, named by
// its title and described by its description, focus trapped and handed
// back to the trigger, Escape and an outside press close it.
//
// Departures: BoardUI's panel is rounded-3xl (24px), which the radius lint
// rule doesn't allow, so it is rounded-tray (20px). `presentation` defaults
// to UI SDK's `auto`, a bottom sheet on small touch screens, which BoardUI
// doesn't have. BoardUI's AlertDialog preset isn't ported: its look is
// DialogHeader's `icon` and `tone` with `showCloseButton={false}`, and UI
// SDK's Alert Dialog gives its behavior.
import type { JSX } from '@solidjs/web';
import {
  Dialog as Root,
  DialogBackdrop,
  DialogClose,
  DialogContent as Content,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/solid/dialog';
import { createSignal, omit, onCleanup, Show } from 'solid-js';

import { CloseGlyph, closeButtonClass } from '../close-button/CloseButton';
import type { Icon } from '../icons/icons';

export { DialogClose, DialogTrigger };

/** BoardUI's widths: 400, 480, 640, and 800px. */
export type DialogSize = 'sm' | 'md' | 'lg' | 'xl';

// The panel keeps 16px from the screen's edges, 24px from sm up, as
// BoardUI's overlay padding does.
const WIDTH: Record<DialogSize, string> = {
  sm: 'w-[min(400px,calc(100%-2rem))] sm:w-[min(400px,calc(100%-3rem))]',
  md: 'w-[min(480px,calc(100%-2rem))] sm:w-[min(480px,calc(100%-3rem))]',
  lg: 'w-[min(640px,calc(100%-2rem))] sm:w-[min(640px,calc(100%-3rem))]',
  xl: 'w-[min(800px,calc(100%-2rem))] sm:w-[min(800px,calc(100%-3rem))]',
};

/** The surface Dialog and Drawer share: BoardUI's ModalDialog. */
export const panelClass =
  'flex min-h-0 flex-col gap-2 overflow-clip py-4 outline-none rounded-tray border border-separator bg-bg shadow-control';

/** `presentation` defaults to `auto`: a bottom sheet on small touch screens. */
export function Dialog(props: Parameters<typeof Root>[0]) {
  return <Root presentation="auto" {...props} />;
}

/** The dimmed page and the panel. Put the header, body, and footer inside. */
export function DialogContent(
  props: Omit<Parameters<typeof Content>[0], 'class'> & {
    size?: DialogSize;
    class?: string;
  },
) {
  const rest = omit(props, 'size', 'class');
  return (
    <>
      <DialogBackdrop class="fixed inset-0 z-50 bg-backdrop-modal transition-opacity duration-300 ease-out data-starting-style:opacity-0 data-ending-style:opacity-0" />
      <Content
        initialFocus="content"
        {...rest}
        class={[
          'fixed inset-0 z-50 m-auto h-fit max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3rem)]',
          panelClass,
          WIDTH[props.size ?? 'md'],
          'transform-gpu transition-[opacity,scale,filter] duration-300 ease-drawer',
          'data-starting-style:opacity-0 data-ending-style:opacity-0',
          'motion-safe:data-starting-style:scale-[0.85] motion-safe:data-starting-style:blur-[4px] motion-safe:data-ending-style:scale-[0.85] motion-safe:data-ending-style:blur-[4px]',
          // The sheet places itself by its top and moves on its own.
          'data-[presentation=sheet]:inset-auto data-[presentation=sheet]:bottom-0 data-[presentation=sheet]:m-0 data-[presentation=sheet]:max-h-[90dvh] data-[presentation=sheet]:w-full data-[presentation=sheet]:rounded-b-none data-[presentation=sheet]:pb-[max(16px,env(safe-area-inset-bottom))]',
          'data-[presentation=sheet]:data-starting-style:scale-100 data-[presentation=sheet]:data-starting-style:blur-none data-[presentation=sheet]:data-ending-style:scale-100 data-[presentation=sheet]:data-ending-style:blur-none',
          props.class,
        ]}
      />
    </>
  );
}

export type DialogHeaderProps = {
  title: JSX.Element;
  /** Supporting copy under the title; it describes the dialog. */
  description?: JSX.Element;
  /** An icon in a 40px circle above the title. */
  icon?: Icon;
  /** `danger` tints the icon circle red. */
  tone?: 'default' | 'danger';
  /** The close button at the top end. Default true. */
  showCloseButton?: boolean;
  closeLabel?: string;
  class?: string;
  /** More under the description, like tabs. */
  children?: JSX.Element;
};

const TONE = {
  default: 'bg-field text-icon-secondary',
  danger: 'bg-danger-tint text-danger-tint-ink',
};

type HeaderParts = {
  Title: typeof DialogTitle;
  Description: typeof DialogDescription;
  Close: typeof DialogClose;
};

/** BoardUI's ModalHeader, on Dialog's or Drawer's own title parts. */
export function PanelHeader(props: DialogHeaderProps & { parts: HeaderParts }) {
  const Icon = () => props.icon;
  return (
    <div class={['flex shrink-0 items-start gap-3 px-4', props.class]}>
      <div class="flex min-w-0 flex-1 flex-col">
        <Show when={Icon()}>
          {(I) => (
            <span
              class={[
                'mb-3 flex size-10 shrink-0 items-center justify-center rounded-full',
                TONE[props.tone ?? 'default'],
              ]}
            >
              {I()({ class: 'size-5' })}
            </span>
          )}
        </Show>
        {/* A 28px row, which the 24px close button centres on. */}
        <props.parts.Title class="m-0 py-1 text-body-medium text-fg">
          {props.title}
        </props.parts.Title>
        <Show when={props.description}>
          <props.parts.Description class="m-0 text-body-regular text-muted">
            {props.description}
          </props.parts.Description>
        </Show>
        {props.children}
      </div>
      <Show when={props.showCloseButton !== false}>
        <props.parts.Close
          aria-label={props.closeLabel ?? 'Close'}
          class={[closeButtonClass('sm'), 'mt-0.5 -me-1']}
        >
          <CloseGlyph size="sm" />
        </props.parts.Close>
      </Show>
    </div>
  );
}

/** The title, an optional icon and description, and a round close button. */
export function DialogHeader(props: DialogHeaderProps) {
  return (
    <PanelHeader
      {...props}
      parts={{
        Title: DialogTitle,
        Description: DialogDescription,
        Close: DialogClose,
      }}
    />
  );
}

/** The soft top edge of a scrolled body: two masked blurs and a wash of the panel. */
function ScrollFade(props: { progress: number }) {
  return (
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 top-0 z-10 h-6"
    >
      <div
        class="absolute inset-0 backdrop-blur-[1px] [mask-image:linear-gradient(to_bottom,black,transparent)]"
        style={{ opacity: props.progress }}
      />
      <div
        class="absolute inset-x-0 top-0 h-4 backdrop-blur-[4px] [mask-image:linear-gradient(to_bottom,black,transparent)]"
        style={{ opacity: props.progress }}
      />
      <div
        class="absolute inset-0 bg-linear-to-b from-bg to-transparent"
        style={{ opacity: props.progress }}
      />
    </div>
  );
}

/**
 * What the dialog holds. It scrolls on its own when the panel runs out of
 * room, under a fade that grows over the first 24px scrolled. As the last
 * part, it takes the panel's bottom padding inside, so a long list scrolls
 * to the panel's edge.
 */
export function DialogBody(props: { class?: string; children: JSX.Element }) {
  const [progress, setProgress] = createSignal(0);
  // A body that scrolls takes focus, so the keyboard can scroll it too.
  const [scrolls, setScrolls] = createSignal(false);
  let observer: ResizeObserver | undefined;
  onCleanup(() => observer?.disconnect());
  const watch = (el: HTMLDivElement) => {
    observer = new ResizeObserver(() =>
      setScrolls(el.scrollHeight > el.clientHeight),
    );
    observer.observe(el);
    // Its children are in place once the ref has run.
    queueMicrotask(() => {
      for (const child of el.children) observer?.observe(child);
    });
  };
  return (
    <div class="group/body relative flex min-h-0 flex-1 flex-col last:-mb-4">
      <div
        ref={watch}
        tabindex={scrolls() ? 0 : undefined}
        onScroll={(e) =>
          setProgress(Math.min(1, Math.max(0, e.currentTarget.scrollTop) / 24))
        }
        class={[
          'min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-1 text-body-regular text-muted outline-none group-last/body:pb-4 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset',
          props.class,
        ]}
      >
        {props.children}
      </div>
      <ScrollFade progress={progress()} />
    </div>
  );
}

/** The dialog's buttons, at the bottom end; stacked full width on the phone. */
export function DialogFooter(props: { class?: string; children: JSX.Element }) {
  return (
    <div
      class={[
        'mt-2 flex shrink-0 flex-col-reverse gap-2 px-4 sm:flex-row sm:items-center sm:justify-end',
        props.class,
      ]}
    >
      {props.children}
    </div>
  );
}
