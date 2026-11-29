import { Button, buttonClass, buttonLabelClass } from '@bica/ui/button/Button';
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverFooter,
  PopoverHeader,
  PopoverTrigger,
} from '@bica/ui/popover/Popover';

const trigger = buttonClass({ variant: 'secondary' });

// Open beside its trigger, with a title, a description, and actions.
export function Open() {
  return (
    <div class="self-start pt-4">
      <Popover defaultOpen presentation="popover">
        <PopoverTrigger class={trigger}>
          <span class={buttonLabelClass()}>Rename</span>
        </PopoverTrigger>
        <PopoverContent>
          <PopoverHeader
            title="Rename session"
            description="Shown in the sidebar and the tab."
          />
          <PopoverFooter>
            <PopoverClose
              class={buttonClass({ variant: 'secondary', size: 'small' })}
            >
              <span class={buttonLabelClass('small')}>Cancel</span>
            </PopoverClose>
            <Button size="small">Save</Button>
          </PopoverFooter>
        </PopoverContent>
      </Popover>
    </div>
  );
}

// BoardUI's info popover: a caret, above its trigger, header only.
export function Arrow() {
  return (
    <div class="self-end pb-4">
      <Popover defaultOpen presentation="popover">
        <PopoverTrigger class={trigger}>
          <span class={buttonLabelClass()}>About</span>
        </PopoverTrigger>
        <PopoverContent showArrow side="top" class="w-72">
          <PopoverHeader
            title="Net revenue retention"
            description="Revenue kept from existing customers over 12 months, upgrades included and churn taken out."
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

// A title alone over free content, named by the title.
export function Title() {
  return (
    <div class="self-start pt-4">
      <Popover defaultOpen presentation="popover">
        <PopoverTrigger class={trigger}>
          <span class={buttonLabelClass()}>Status</span>
        </PopoverTrigger>
        <PopoverContent>
          <PopoverHeader title="All systems normal" />
          <p class="text-body-2-regular text-muted">Every agent is running.</p>
        </PopoverContent>
      </Popover>
    </div>
  );
}

// Ours only: UI SDK's bottom sheet, which BoardUI doesn't have.
export function Sheet() {
  return (
    <Popover defaultOpen presentation="sheet">
      <PopoverTrigger class={trigger}>
        <span class={buttonLabelClass()}>Filters</span>
      </PopoverTrigger>
      <PopoverContent>
        <PopoverHeader title="Filters" description="Show only what matches." />
        <PopoverFooter>
          <PopoverClose class={buttonClass({ size: 'small' })}>
            <span class={buttonLabelClass('small')}>Done</span>
          </PopoverClose>
        </PopoverFooter>
      </PopoverContent>
    </Popover>
  );
}

// The caret on a side: placed before its trigger.
export function Side() {
  return (
    <div class="self-center ps-60">
      <Popover defaultOpen presentation="popover">
        <PopoverTrigger class={trigger}>
          <span class={buttonLabelClass()}>Help</span>
        </PopoverTrigger>
        <PopoverContent showArrow side="left" class="w-56">
          <PopoverHeader
            title="Shortcuts"
            description="Press ? anywhere to see them all."
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
