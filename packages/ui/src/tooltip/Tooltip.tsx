// BoardUI's tooltip (https://www.boardui.com/components/tooltip, MIT): a white
// surface with a hairline border, the dropdown shadow, and a caret drawn per
// side, 10px from its trigger, growing in and out of a blur. Sizes: sm
// (caption 12px) and md (body 14px, 10px radius). The behavior is UI SDK's:
// hover and focus open, Escape closes, it flips and shifts to stay on screen,
// tooltips in a row open at once, and `shortcut` shows its keys.
//
// Departures: the scale and blur only play without reduced motion, and a
// tooltip that opens at once, after another, skips its transition. A
// shortcut is BoardUI's subtle Kbd, which its tooltip has no slot for.
import type { JSX } from '@solidjs/web';
import {
  Tooltip as Root,
  TooltipArrow,
  TooltipContent as Content,
  TooltipShortcut as Shortcut,
  TooltipTrigger,
} from '@ui-sdk/solid/tooltip';
import { For, omit } from 'solid-js';

import { kbdClass } from '../kbd/Kbd';

export { Root as Tooltip, TooltipTrigger };

export type TooltipSize = 'sm' | 'md';

const SIZES: Record<TooltipSize, string> = {
  sm: 'rounded-lg px-2.5 py-1.5 text-caption-1-medium',
  md: 'rounded-card px-3 py-2 text-body-medium',
};

type ContentProps = Parameters<typeof Content>[0] & {
  /** `sm` is 12px caption type, `md` 14px body type. Default `sm`. */
  size?: TooltipSize;
  /** Show the caret pointing at the trigger. Default `true`. */
  showArrow?: boolean;
  children?: JSX.Element;
};

export function TooltipContent(props: ContentProps) {
  const rest = omit(props, 'class', 'children', 'size', 'showArrow');
  return (
    <Content
      sideOffset={10}
      collisionPadding={12}
      {...rest}
      class={[
        'pointer-events-none z-120 max-w-60 overflow-visible border border-line bg-surface text-fg shadow-menu select-none',
        SIZES[props.size ?? 'sm'],
        'transition duration-200 ease-[cubic-bezier(0,0,0.2,1)]',
        'data-starting-style:opacity-0 motion-safe:data-starting-style:scale-90 motion-safe:data-starting-style:blur-[4px]',
        'data-ending-style:opacity-0 motion-safe:data-ending-style:scale-90 motion-safe:data-ending-style:blur-[4px]',
        'data-instant:transition-none',
        props.class as string,
      ]}
    >
      {props.showArrow === false ? null : <Caret />}
      {props.children}
    </Content>
  );
}

/** The keys of the tooltip's `shortcut`, formatted for the platform, on BoardUI's subtle Kbd. */
export function TooltipShortcut(props: { shortcut?: string }) {
  return (
    <Shortcut
      shortcut={props.shortcut}
      class={['ms-2', kbdClass(true)]}
      render={(p) => <kbd {...p} />}
    />
  );
}

// BoardUI draws one caret per side rather than turning one, so each box is
// its true footprint. The path is open on the edge against the body, where
// the fill covers the border, so the border runs on along the two others.
const CARETS = [
  {
    side: 'top',
    width: 12,
    height: 7,
    path: 'M0 0 L6 6 L12 0',
    shadow: '0 1.5px 1px',
  },
  {
    side: 'bottom',
    width: 12,
    height: 7,
    path: 'M0 7 L6 1 L12 7',
    shadow: '0 -1.5px 1px',
  },
  {
    side: 'left',
    width: 7,
    height: 12,
    path: 'M0 0 L6 6 L0 12',
    shadow: '0 1.5px 1px',
  },
  {
    side: 'right',
    width: 7,
    height: 12,
    path: 'M7 0 L1 6 L7 12',
    shadow: '0 1.5px 1px',
  },
] as const;

const SHOW = {
  top: 'group-data-[side=top]/arrow:block',
  bottom: 'group-data-[side=bottom]/arrow:block',
  left: 'group-data-[side=left]/arrow:block',
  right: 'group-data-[side=right]/arrow:block',
};

// React Aria's OverlayArrow: placed at 100% on the side the tooltip landed
// on, centred on the trigger. UI SDK's `--arrow-offset` is already
// the arrow's start, half its width before the trigger's centre.
function Caret() {
  return (
    <TooltipArrow
      class={[
        'group/arrow absolute',
        'data-[side=top]:top-full data-[side=bottom]:bottom-full data-[side=left]:left-full data-[side=right]:right-full',
        'data-[side=top]:left-(--arrow-offset) data-[side=bottom]:left-(--arrow-offset)',
        'data-[side=left]:top-(--arrow-offset) data-[side=right]:top-(--arrow-offset)',
        // React Aria lands BoardUI's caret 1px past the trigger's centre.
        'data-[side=top]:ml-px data-[side=bottom]:ml-px data-[side=left]:mt-px data-[side=right]:mt-px',
      ]}
    >
      <For each={CARETS}>
        {(caret) => (
          <svg
            width={caret.width}
            height={caret.height}
            viewBox={`0 0 ${caret.width} ${caret.height}`}
            class={`hidden overflow-visible fill-surface stroke-line ${SHOW[caret.side]}`}
            style={{ filter: `drop-shadow(${caret.shadow} rgb(0 0 0 / 0.05))` }}
            aria-hidden="true"
          >
            <path d={caret.path} />
          </svg>
        )}
      </For>
    </TooltipArrow>
  );
}
