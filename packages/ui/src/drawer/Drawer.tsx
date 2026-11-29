// BoardUI's drawer (https://www.boardui.com/components/drawer, MIT): a panel
// that slides in from an edge over a page dimmed to black/40, floating 8px
// inside the screen (12px from sm up) with every corner round, on the
// modal's surface, holding the modal's header, body, and footer. Side
// drawers are 320, 400, or 600px wide; top and bottom ones span the screen,
// up to 85% of its height. The behavior is UI SDK's Drawer: modal, named by
// its title, dragged or swiped back to its edge to close, Escape and an
// outside press too; `start` and `end` follow the reading direction.
//
// Departures: UI SDK moves the panel with its own spring, fitted to iOS,
// in place of BoardUI's 300ms slide from 24px past the edge; the 4px blur
// it sharpens from is BoardUI's. The panel is rounded-tray (20px) for
// BoardUI's rounded-3xl (24px), which the radius lint rule doesn't allow.
import {
  Drawer as Root,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent as Content,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@ui-sdk/solid/drawer';
import { omit } from 'solid-js';

import {
  DialogBody,
  DialogFooter,
  type DialogHeaderProps,
  PanelHeader,
  panelClass,
} from '../dialog/Dialog';

export { DrawerClose, DrawerTrigger };
export { DialogBody as DrawerBody, DialogFooter as DrawerFooter };

export type DrawerPlacement = 'start' | 'end' | 'top' | 'bottom';
/** BoardUI's side widths: 320, 400, and 600px. */
export type DrawerSize = 'sm' | 'md' | 'lg';

const SIZE: Record<DrawerSize, string> = {
  sm: 'data-[side=left]:max-w-[320px] data-[side=right]:max-w-[320px]',
  md: 'data-[side=left]:max-w-[400px] data-[side=right]:max-w-[400px]',
  lg: 'data-[side=left]:max-w-[600px] data-[side=right]:max-w-[600px]',
};

/** `placement` is the edge it slides in from, `end` by default. */
export function Drawer(
  props: Omit<Parameters<typeof Root>[0], 'side'> & {
    placement?: DrawerPlacement;
  },
) {
  const rest = omit(props, 'placement');
  return <Root {...rest} side={props.placement ?? 'end'} />;
}

/** The dimmed page and the panel. Put the header, body, and footer inside. */
export function DrawerContent(
  props: Omit<Parameters<typeof Content>[0], 'class'> & {
    size?: DrawerSize;
    class?: string;
  },
) {
  const rest = omit(props, 'size', 'class');
  return (
    <>
      <DrawerBackdrop class="fixed inset-0 z-50 bg-backdrop-drawer" />
      <Content
        initialFocus="content"
        {...rest}
        class={[
          panelClass,
          // The viewport has no padding of its own, so the inset is margin.
          'm-2 w-[calc(100%-1rem)] sm:m-3 sm:w-[calc(100%-1.5rem)]',
          'data-[side=bottom]:max-h-[calc((100%-1rem)*0.85)] data-[side=top]:max-h-[calc((100%-1rem)*0.85)] sm:data-[side=bottom]:max-h-[calc((100%-1.5rem)*0.85)] sm:data-[side=top]:max-h-[calc((100%-1.5rem)*0.85)]',
          SIZE[props.size ?? 'md'],
          'transition-[filter] duration-300 ease-drawer motion-safe:data-starting-style:blur-[4px] motion-safe:data-ending-style:blur-[4px]',
          props.class,
        ]}
      />
    </>
  );
}

/** The title, an optional icon and description, and a round close button. */
export function DrawerHeader(props: DialogHeaderProps) {
  return (
    <PanelHeader
      {...props}
      parts={{
        Title: DrawerTitle,
        Description: DrawerDescription,
        Close: DrawerClose,
      }}
    />
  );
}
