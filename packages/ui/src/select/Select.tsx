// BoardUI's select (https://www.boardui.com/components/select, MIT): a white
// trigger with a hairline border, a soft shadow, and BoardUI's own 2px
// chevron, opening its menu panel, where the highlighted and the selected
// rows share the hover fill. `compact` (the default) is a tight panel as
// wide as the trigger; `comfortable` is the roomy 266px menu. A long list
// scrolls under a soft top blur. The behavior is UI SDK's select-only
// combobox: arrow keys, Home and End, typeahead, Escape, focus return, form
// submission, and a bottom sheet on small touch screens.
//
// Departures: the compact panel's radius is 16px, as BoardUI's 14px has no
// class in the radius set. BoardUI has no bottom sheet, so on the phone the
// list rises from the bottom, full width with the drawer's 20px top corners.
// BoardUI has no invalid look, so neither does this; a Field still marks the
// trigger `aria-invalid`.
import type { JSX } from '@solidjs/web';
import {
  Select as Root,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectList,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/solid/select';
import { createSignal, For, Show } from 'solid-js';

export type SelectItemData = {
  value: string;
  label: string;
  disabled?: boolean;
};

/** BoardUI's names: `md` is 36px tall, `sm` 26px for dense places. */
export type SelectSize = 'sm' | 'md';

/** The open menu's density. */
export type SelectVariant = 'compact' | 'comfortable';

const TRIGGER = [
  'group/trigger flex w-full cursor-pointer items-center justify-between rounded-card',
  'border border-line bg-surface shadow-control text-fg',
  'transition-[background-color,border-color,box-shadow,padding,font-size] duration-200',
  'hover:border-line-strong hover:bg-hover',
  'outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2',
  'disabled:cursor-not-allowed disabled:bg-disabled disabled:text-faint disabled:shadow-none',
].join(' ');

const TRIGGER_SIZE: Record<SelectSize, string> = {
  sm: 'gap-1 px-[7px] py-1 text-body-2-medium',
  md: 'gap-1.5 px-2.5 py-2 text-body-medium',
};

const PANEL = [
  'group/panel m-0 flex max-w-[calc(100vw-32px)] flex-col overflow-y-auto',
  'border border-line bg-surface shadow-menu',
  'transition duration-150 ease-[cubic-bezier(0,0,0.2,1)]',
  'data-starting-style:scale-95 data-starting-style:opacity-0 data-starting-style:blur-[2px]',
  'data-ending-style:scale-95 data-ending-style:opacity-0 data-ending-style:blur-[2px]',
  'data-[side=bottom]:origin-top-left rtl:data-[side=bottom]:origin-top-right data-[side=top]:origin-bottom-left rtl:data-[side=top]:origin-bottom-right',
  'data-[side=left]:origin-right data-[side=right]:origin-left',
  // A bottom sheet on the phone: full width, round on top, clear of the
  // home indicator. UI SDK owns its `translate`.
  'data-[presentation=sheet]:w-full data-[presentation=sheet]:max-w-none data-[presentation=sheet]:rounded-t-tray data-[presentation=sheet]:rounded-b-none data-[presentation=sheet]:border-b-0 data-[presentation=sheet]:pb-[max(4px,env(safe-area-inset-bottom))] data-[presentation=sheet]:shadow-sheet',
].join(' ');

const PANEL_VARIANT: Record<SelectVariant, string> = {
  // As wide as the trigger, or as its longest row.
  compact: 'w-max min-w-(--anchor-width) rounded-sheet p-1',
  comfortable: 'w-[266px] rounded-sheet p-2',
};

// Six rows and half of the seventh, so a longer list reads as one that
// scrolls; the comfortable menu keeps its 240px.
const LIST_HEIGHT = {
  comfortable: 'max-h-[240px]',
  sm: 'max-h-[219px]',
  md: 'max-h-[232px]',
};

const ITEM = [
  'flex w-full cursor-pointer items-center gap-2 rounded-card text-start',
  'text-fg outline-none transition-colors',
  'data-highlighted:bg-hover data-selected:bg-hover',
  'data-disabled:cursor-not-allowed data-disabled:text-disabled-ink',
].join(' ');

export function Select(props: {
  items: SelectItemData[];
  value?: string | null;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Visible label above the trigger, which names it. Without one, pass `aria-label`. */
  label?: JSX.Element;
  'aria-label'?: string;
  placeholder?: string;
  /** `md` (default) or `sm` for dense places. */
  size?: SelectSize;
  /** The open menu's density: `compact` (default) or the roomier `comfortable`. */
  variant?: SelectVariant;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  /** Opens the list at first, for stories and screenshots. */
  defaultOpen?: boolean;
  /** `auto` turns the list into a bottom sheet on small touch screens. */
  presentation?: 'popover' | 'sheet' | 'auto';
  class?: string;
}) {
  const size = () => props.size ?? 'md';
  const variant = () => props.variant ?? 'compact';
  const compactRows = () => size() === 'sm' || variant() === 'compact';
  return (
    <Root
      items={props.items}
      value={props.value}
      defaultValue={props.defaultValue}
      onValueChange={(value) => {
        if (typeof value === 'string') props.onValueChange?.(value);
      }}
      placeholder={props.placeholder}
      disabled={props.disabled}
      required={props.required}
      name={props.name}
      defaultOpen={props.defaultOpen}
      presentation={props.presentation ?? 'auto'}
    >
      <div
        class={[
          'flex flex-col',
          props.label ? 'gap-1' : undefined,
          props.class,
        ]}
      >
        <Show when={props.label}>
          <SelectLabel class="flex cursor-default items-center gap-0.5 text-body-medium text-fg">
            {props.label}
          </SelectLabel>
        </Show>
        <SelectTrigger
          aria-label={props['aria-label']}
          class={[TRIGGER, TRIGGER_SIZE[size()]]}
        >
          <SelectValue
            class={[
              'flex min-w-0 items-center truncate',
              size() === 'sm' ? 'gap-1' : 'gap-[5px]',
            ]}
          />
          <svg
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            class={[
              'shrink-0 text-icon-secondary transition-transform duration-200 group-data-open/trigger:rotate-180',
              size() === 'sm' ? 'size-3.5' : 'size-4',
            ]}
          >
            <path
              d="M4 7L7.29289 10.2929C7.68342 10.6834 8.31658 10.6834 8.70711 10.2929L12 7"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
          </svg>
        </SelectTrigger>
      </div>
      <SelectContent
        sideOffset={4}
        collisionPadding={8}
        class={[PANEL, PANEL_VARIANT[variant()]]}
      >
        <ScrollFaded
          class={
            variant() === 'comfortable'
              ? LIST_HEIGHT.comfortable
              : LIST_HEIGHT[size()]
          }
        >
          <For each={props.items}>
            {(item) => (
              <SelectItem
                value={item.value}
                disabled={item.disabled}
                class={[
                  ITEM,
                  compactRows() ? 'px-2 py-1.5' : 'p-2',
                  size() === 'sm' ? 'text-body-2-medium' : 'text-body-medium',
                ]}
              >
                {item.label}
              </SelectItem>
            )}
          </For>
        </ScrollFaded>
      </SelectContent>
    </Root>
  );
}

/**
 * The list and BoardUI's soft top edge: a 24px masked 1px blur, a 16px
 * masked 4px blur nearer the edge, and a wash of the panel's color, each
 * fading in over the first 24px scrolled, so a list at its top shows none.
 * Opacity goes on each layer, never the wrapper: a translucent parent
 * becomes the backdrop root, and the blurs would sample nothing.
 */
function ScrollFaded(props: { class: string; children: JSX.Element }) {
  const [progress, setProgress] = createSignal(0, {
    name: 'select-scroll-fade',
  });
  return (
    <div class="relative flex min-h-0 flex-col">
      <SelectList
        onScroll={(event: Event) =>
          setProgress(
            Math.min(
              1,
              Math.max(0, (event.currentTarget as HTMLElement).scrollTop) / 24,
            ),
          )
        }
        class={[
          'flex min-h-0 w-full flex-col gap-1 overflow-y-auto overscroll-contain scroll-pt-6 outline-none group-data-[presentation=sheet]/panel:max-h-[70dvh]',
          props.class,
        ]}
      >
        {props.children}
      </SelectList>
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-0 top-0 z-10 h-6"
      >
        <div
          class="absolute inset-0 backdrop-blur-[1px] [mask-image:linear-gradient(to_bottom,black,transparent)]"
          style={{ opacity: progress() }}
        />
        <div
          class="absolute inset-x-0 top-0 h-4 backdrop-blur-[4px] [mask-image:linear-gradient(to_bottom,black,transparent)]"
          style={{ opacity: progress() }}
        />
        <div
          class="absolute inset-0 bg-linear-to-b from-surface to-transparent"
          style={{ opacity: progress() }}
        />
      </div>
    </div>
  );
}
