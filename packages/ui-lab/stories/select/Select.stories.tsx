import { Force } from '../../playground/Force';
import { Select, type SelectItemData } from '@bica/ui/select/Select';

export const repeats: SelectItemData[] = [
  { value: 'once', label: 'Once' },
  { value: 'hourly', label: 'Every hour' },
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Every weekday' },
  { value: 'weekly', label: 'Every week' },
  { value: 'monthly', label: 'Every month', disabled: true },
];

export function States() {
  return (
    <div class="grid w-[min(560px,calc(100vw-48px))] grid-cols-2 sm:grid-cols-3 items-end gap-3">
      <Select aria-label="Rest" items={repeats} defaultValue="daily" />
      <Force state="hover">
        <Select aria-label="Hover" items={repeats} defaultValue="daily" />
      </Force>
      <Force state="focus">
        <Select aria-label="Focus" items={repeats} defaultValue="daily" />
      </Force>
      <Select aria-label="Placeholder" items={repeats} placeholder="Repeat…" />
      <Select
        aria-label="Disabled"
        items={repeats}
        defaultValue="daily"
        disabled
      />
      <Select label="How often" items={repeats} defaultValue="daily" />
      <Select
        aria-label="Small"
        size="sm"
        items={repeats}
        defaultValue="daily"
      />
      <Force state="hover">
        <Select
          aria-label="Small hover"
          size="sm"
          items={repeats}
          defaultValue="daily"
        />
      </Force>
      <Select
        aria-label="Small disabled"
        size="sm"
        items={repeats}
        defaultValue="daily"
        disabled
      />
    </div>
  );
}

export function Open() {
  return (
    <div class="h-[340px] w-56">
      <Select
        aria-label="How often"
        items={repeats}
        defaultValue="weekdays"
        defaultOpen
        presentation="popover"
      />
    </div>
  );
}

export function Comfortable() {
  return (
    <div class="h-[340px] w-56">
      <Select
        aria-label="How often"
        variant="comfortable"
        items={repeats}
        defaultValue="weekdays"
        defaultOpen
        presentation="popover"
      />
    </div>
  );
}

export function Small() {
  return (
    <div class="h-[300px] w-44">
      <Select
        aria-label="How often"
        size="sm"
        items={repeats}
        defaultValue="weekdays"
        defaultOpen
        presentation="popover"
      />
    </div>
  );
}

export function Sheet() {
  return (
    <Select
      aria-label="How often"
      items={repeats}
      defaultValue="weekdays"
      defaultOpen
      presentation="sheet"
    />
  );
}
