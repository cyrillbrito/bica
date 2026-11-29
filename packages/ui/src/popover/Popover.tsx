// BoardUI's popover (https://www.boardui.com/components/popover, MIT): a
// white panel, radius 20 with 6px padding, a hairline border and the
// dropdown shadow, around a dialog padded 10px more that stacks its header,
// content, and footer 12px apart. The header is a medium title over a grey
// line, and an optional caret points at the trigger. It grows in and out
// from the trigger over 150ms with a fade, scale 0.95, and a 2px blur, and
// reduced motion keeps only the fade.
//
// The behavior is UI SDK's Popover: a dialog named by its title and
// described by its description, Escape and an outside press close it,
// pressing the trigger again closes it, focus returns to the trigger, it
// flips and shifts to stay on screen, and it turns into a bottom sheet on
// small touch screens.
//
// Departures: UI SDK's content is the dialog itself, where React Aria nests
// a dialog inside the popover, so the dialog role sits on the outer panel
// and the inner one is a plain div with the dialog's classes. Placement is
// UI SDK's `side` and `align` instead of React Aria's `placement`, with
// BoardUI's defaults (bottom, centred, 8px away, 10px with the caret, 12px
// from the viewport's edges). The panel caps its height at the room left
// and scrolls its inner div, which BoardUI doesn't. The bottom sheet is UI
// SDK's, which BoardUI doesn't have: the same panel, full width, square at
// the bottom.
import type { JSX } from '@solidjs/web';
import {
  PopoverArrow,
  PopoverClose,
  PopoverContent as Content,
  PopoverDescription as Description,
  Popover as Root,
  PopoverTitle as Title,
  PopoverTrigger,
} from '@ui-sdk/solid/popover';
import { For, omit, Show } from 'solid-js';

export { PopoverClose, PopoverTrigger };

/** `presentation` defaults to `auto`: a bottom sheet on small touch screens. */
export function Popover(props: Parameters<typeof Root>[0]) {
  return <Root presentation="auto" {...props} />;
}

type ContentProps = Omit<
  Parameters<typeof Content>[0],
  'class' | 'children'
> & {
  /** Draw a caret pointing at the trigger. */
  showArrow?: boolean;
  /** Classes on the panel, such as a width (default 320px). */
  class?: string;
  /** Classes on the inner dialog; `p-0` suits rows that pad themselves. */
  dialogClass?: string;
  children?: JSX.Element;
};

export function PopoverContent(props: ContentProps) {
  const rest = omit(props, 'class', 'dialogClass', 'showArrow', 'children');
  return (
    <Content
      sideOffset={props.showArrow ? 10 : 8}
      collisionPadding={12}
      {...rest}
      class={[
        // The default width has no specificity, so a width in `class` wins
        // without tailwind-merge, as it does in BoardUI.
        '[:where(&)]:w-80',
        'flex max-h-(--available-height) max-w-[calc(100vw-32px)] flex-col overflow-visible text-fg outline-none',
        'rounded-tray border border-line bg-surface p-1.5 shadow-menu',
        'origin-(--transform-origin) transition-[opacity,scale,filter] duration-150 ease-out',
        'data-starting-style:opacity-0 data-ending-style:opacity-0',
        'motion-safe:data-starting-style:scale-95 motion-safe:data-starting-style:blur-[2px]',
        'motion-safe:data-ending-style:scale-95 motion-safe:data-ending-style:blur-[2px]',
        'data-[presentation=sheet]:max-h-[85dvh] data-[presentation=sheet]:w-full data-[presentation=sheet]:max-w-none data-[presentation=sheet]:rounded-b-none data-[presentation=sheet]:pb-[max(6px,env(safe-area-inset-bottom))] data-[presentation=sheet]:shadow-sheet',
        props.class,
      ]}
    >
      <Show when={props.showArrow}>
        <Caret />
      </Show>
      <div
        data-slot="popover-body"
        class={[
          'flex min-h-0 flex-col gap-3 overflow-y-auto p-2.5 outline-none',
          props.dialogClass,
        ]}
      >
        {props.children}
      </div>
    </Content>
  );
}

// BoardUI's caret, Tooltip's: one drawing per side, open on the edge that
// touches the panel so only its two outer edges take the border, and laid
// over the panel's border so the fill hides it there. UI SDK sets its
// offset along the edge.
const CARETS = {
  top: { w: 12, h: 7, d: 'M0 0 L6 6 L12 0', shadow: '0 1.5px 1px' },
  bottom: { w: 12, h: 7, d: 'M0 7 L6 1 L12 7', shadow: '0 -1.5px 1px' },
  left: { w: 7, h: 12, d: 'M0 0 L6 6 L0 12', shadow: '0 1.5px 1px' },
  right: { w: 7, h: 12, d: 'M7 0 L1 6 L7 12', shadow: '0 1.5px 1px' },
};

const SIDES = ['top', 'bottom', 'left', 'right'] as const;

const SHOWN = {
  top: 'not-group-data-[side=top]/arrow:hidden',
  bottom: 'not-group-data-[side=bottom]/arrow:hidden',
  left: 'not-group-data-[side=left]/arrow:hidden',
  right: 'not-group-data-[side=right]/arrow:hidden',
};

function Caret() {
  return (
    <PopoverArrow
      class={[
        'group/arrow pointer-events-none absolute',
        'data-[side=top]:top-full data-[side=bottom]:bottom-full data-[side=left]:left-full data-[side=right]:right-full',
        // React Aria lands BoardUI's caret 1px past the trigger's centre.
        'data-[side=top]:ml-px data-[side=bottom]:ml-px data-[side=left]:mt-px data-[side=right]:mt-px',
      ]}
    >
      <For each={SIDES}>
        {(side) => (
          <svg
            aria-hidden="true"
            width={CARETS[side].w}
            height={CARETS[side].h}
            viewBox={`0 0 ${CARETS[side].w} ${CARETS[side].h}`}
            class={[
              'block overflow-visible fill-surface stroke-line',
              SHOWN[side],
            ]}
            style={{
              filter: `drop-shadow(${CARETS[side].shadow} rgb(0 0 0 / 0.05))`,
            }}
          >
            <path d={CARETS[side].d} />
          </svg>
        )}
      </For>
    </PopoverArrow>
  );
}

type TextProps<T extends (props: never) => JSX.Element> = Omit<
  Parameters<T>[0],
  'class'
> & { class?: string };

/** Names the popover: BoardUI's header title. */
export function PopoverTitle(props: TextProps<typeof Title>) {
  const rest = omit(props, 'class');
  return (
    <Title {...rest} class={['m-0 text-body-medium text-fg', props.class]} />
  );
}

/** Describes the popover: BoardUI's header line. */
export function PopoverDescription(props: TextProps<typeof Description>) {
  const rest = omit(props, 'class');
  return (
    <Description
      {...rest}
      class={['m-0 text-body-2-regular text-muted', props.class]}
    />
  );
}

/** Title and supporting copy; the title names the popover. */
export function PopoverHeader(props: {
  title: JSX.Element;
  description?: JSX.Element;
  class?: string;
}) {
  return (
    <div class={['flex flex-col gap-0.5', props.class]}>
      <PopoverTitle>{props.title}</PopoverTitle>
      <Show when={props.description}>
        {(description) => (
          <PopoverDescription>{description()}</PopoverDescription>
        )}
      </Show>
    </div>
  );
}

/** A trailing row of actions. */
export function PopoverFooter(props: {
  class?: string;
  children?: JSX.Element;
}) {
  return (
    <div class={['flex items-center justify-end gap-2', props.class]}>
      {props.children}
    </div>
  );
}
