import {
  Drawer as Root,
  DrawerBackdrop,
  DrawerContent as Content,
} from '@ui-sdk/solid/drawer';
import { omit } from 'solid-js';

export type DrawerPlacement = 'start' | 'end' | 'top' | 'bottom';
/** Side widths: 320, 400, and 600px. */
export type DrawerSize = 'sm' | 'md' | 'lg';

const SIZE: Record<DrawerSize, string> = {
  sm: 'data-[side=left]:max-w-80 data-[side=right]:max-w-80',
  md: 'data-[side=left]:max-w-100 data-[side=right]:max-w-100',
  lg: 'data-[side=left]:max-w-150 data-[side=right]:max-w-150',
};

/**
 * A panel that slides in from an edge over the dimmed page, floating a
 * little inside the screen: the sidebar and the side panel on the phone.
 * UI SDK's Drawer gives the behavior: modal, dragged or swiped back to its
 * edge to close, Escape and an outside press too. `placement` is the edge
 * it comes from, `end` by default; `start` and `end` follow the reading
 * direction.
 */
export function Drawer(
  props: Omit<Parameters<typeof Root>[0], 'side'> & {
    placement?: DrawerPlacement;
  },
) {
  const rest = omit(props, 'placement');
  return <Root {...rest} side={props.placement ?? 'end'} />;
}

/** The dimmed page and the panel, which holds the children. */
export function DrawerContent(
  props: Omit<Parameters<typeof Content>[0], 'class'> & {
    size?: DrawerSize;
    class?: string;
  },
) {
  const rest = omit(props, 'size', 'class');
  return (
    <>
      <DrawerBackdrop class="fixed inset-0 z-50 bg-backdrop" />
      <Content
        initialFocus="content"
        {...rest}
        class={[
          'flex min-h-0 flex-col overflow-clip rounded-tray border border-line bg-bg shadow-sheet outline-none',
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
