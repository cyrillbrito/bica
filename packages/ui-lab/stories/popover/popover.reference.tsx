import { Button } from '@/components/base/buttons/button';
import {
  Popover,
  PopoverFooter,
  PopoverHeader,
  PopoverTrigger,
} from '@/components/base/popover/popover';

// Open beside its trigger, with a title, a description, and actions.
export function Open() {
  return (
    <div className="self-start pt-4">
      <PopoverTrigger defaultOpen>
        <Button variant="secondary">Rename</Button>
        <Popover>
          <PopoverHeader
            title="Rename session"
            description="Shown in the sidebar and the tab."
          />
          <PopoverFooter>
            <Button variant="secondary" size="small">
              Cancel
            </Button>
            <Button size="small">Save</Button>
          </PopoverFooter>
        </Popover>
      </PopoverTrigger>
    </div>
  );
}

// BoardUI's info popover: a caret, above its trigger, header only.
export function Arrow() {
  return (
    <div className="self-end pb-4">
      <PopoverTrigger defaultOpen>
        <Button variant="secondary">About</Button>
        <Popover showArrow placement="top" className="w-72">
          <PopoverHeader
            title="Net revenue retention"
            description="Revenue kept from existing customers over 12 months, upgrades included and churn taken out."
          />
        </Popover>
      </PopoverTrigger>
    </div>
  );
}

// A title alone over free content, named by the title.
export function Title() {
  return (
    <div className="self-start pt-4">
      <PopoverTrigger defaultOpen>
        <Button variant="secondary">Status</Button>
        <Popover>
          <PopoverHeader title="All systems normal" />
          <p className="text-body-2-regular text-text-secondary">
            Every agent is running.
          </p>
        </Popover>
      </PopoverTrigger>
    </div>
  );
}

// The caret on a side: placed before its trigger.
export function Side() {
  return (
    <div className="self-center ps-60">
      <PopoverTrigger defaultOpen>
        <Button variant="secondary">Help</Button>
        <Popover showArrow placement="start" className="w-56">
          <PopoverHeader
            title="Shortcuts"
            description="Press ? anywhere to see them all."
          />
        </Popover>
      </PopoverTrigger>
    </div>
  );
}
