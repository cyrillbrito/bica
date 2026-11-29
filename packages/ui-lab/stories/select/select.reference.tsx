import { Select, SelectItem } from '@/components/base/select/select';
import { Force } from '../../reference/Force';

const repeats = [
  { value: 'once', label: 'Once' },
  { value: 'hourly', label: 'Every hour' },
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Every weekday' },
  { value: 'weekly', label: 'Every week' },
  { value: 'monthly', label: 'Every month', disabled: true },
];

function Repeat(props: Omit<React.ComponentProps<typeof Select>, 'children'>) {
  return (
    <Select {...props}>
      {repeats.map((r) => (
        <SelectItem key={r.value} id={r.value} isDisabled={r.disabled}>
          {r.label}
        </SelectItem>
      ))}
    </Select>
  );
}

export function States() {
  return (
    <div className="grid w-[min(560px,calc(100vw-48px))] grid-cols-2 sm:grid-cols-3 items-end gap-3">
      <Repeat aria-label="Rest" defaultValue="daily" />
      <Force state="hover">
        <Repeat aria-label="Hover" defaultValue="daily" />
      </Force>
      <Force state="focus">
        <Repeat aria-label="Focus" defaultValue="daily" />
      </Force>
      <Repeat aria-label="Placeholder" placeholder="Repeat…" />
      <Repeat aria-label="Disabled" defaultValue="daily" isDisabled />
      <Repeat label="How often" defaultValue="daily" />
      <Repeat aria-label="Small" size="sm" defaultValue="daily" />
      <Force state="hover">
        <Repeat aria-label="Small hover" size="sm" defaultValue="daily" />
      </Force>
      <Repeat
        aria-label="Small disabled"
        size="sm"
        defaultValue="daily"
        isDisabled
      />
    </div>
  );
}

export function Open() {
  return (
    <div className="h-[340px] w-56">
      <Repeat aria-label="How often" defaultValue="weekdays" />
    </div>
  );
}

export function Comfortable() {
  return (
    <div className="h-[340px] w-56">
      <Repeat
        aria-label="How often"
        variant="comfortable"
        defaultValue="weekdays"
      />
    </div>
  );
}

export function Small() {
  return (
    <div className="h-[300px] w-44">
      <Repeat aria-label="How often" size="sm" defaultValue="weekdays" />
    </div>
  );
}
