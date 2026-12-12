import { Force } from '../../playground/Force';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@bica/ui/segmented-control/SegmentedControl';

export function States() {
  return (
    <div class="flex flex-col items-start gap-3">
      <SegmentedControl aria-label="Rest" defaultValue="week">
        <SegmentedControlItem value="day">Day</SegmentedControlItem>
        <SegmentedControlItem value="week">Week</SegmentedControlItem>
        <SegmentedControlItem value="month">Month</SegmentedControlItem>
      </SegmentedControl>
      <SegmentedControl aria-label="Hover" defaultValue="week">
        <SegmentedControlItem value="day">Day</SegmentedControlItem>
        <SegmentedControlItem value="week">Week</SegmentedControlItem>
        <Force state="hover">
          <SegmentedControlItem value="month">Month</SegmentedControlItem>
        </Force>
      </SegmentedControl>
      <SegmentedControl aria-label="Focus" defaultValue="week">
        <SegmentedControlItem value="day">Day</SegmentedControlItem>
        <Force state="focus">
          <SegmentedControlItem value="week">Week</SegmentedControlItem>
        </Force>
        <SegmentedControlItem value="month">Month</SegmentedControlItem>
      </SegmentedControl>
      <SegmentedControl aria-label="Disabled item" defaultValue="week">
        <SegmentedControlItem value="day">Day</SegmentedControlItem>
        <SegmentedControlItem value="week">Week</SegmentedControlItem>
        <SegmentedControlItem value="month" disabled>
          Month
        </SegmentedControlItem>
      </SegmentedControl>
      <SegmentedControl aria-label="Disabled" defaultValue="week" disabled>
        <SegmentedControlItem value="day">Day</SegmentedControlItem>
        <SegmentedControlItem value="week">Week</SegmentedControlItem>
        <SegmentedControlItem value="month">Month</SegmentedControlItem>
      </SegmentedControl>
    </div>
  );
}

export function Variants() {
  return (
    <div class="flex flex-col items-start gap-3">
      <SegmentedControl aria-label="Solid" defaultValue="monthly">
        <SegmentedControlItem value="weekly">Weekly</SegmentedControlItem>
        <SegmentedControlItem value="monthly">Monthly</SegmentedControlItem>
        <SegmentedControlItem value="yearly">Yearly</SegmentedControlItem>
      </SegmentedControl>
      <SegmentedControl
        aria-label="Plain"
        variant="plain"
        defaultValue="monthly"
      >
        <SegmentedControlItem value="weekly">Weekly</SegmentedControlItem>
        <SegmentedControlItem value="monthly">Monthly</SegmentedControlItem>
        <Force state="hover">
          <SegmentedControlItem value="yearly">Yearly</SegmentedControlItem>
        </Force>
      </SegmentedControl>
    </div>
  );
}

/** Bica's `small`, for menus and toolbars, under BoardUI's one size. */
export function Sizes() {
  return (
    <div class="flex flex-col items-start gap-3">
      <SegmentedControl aria-label="Medium" defaultValue="split">
        <SegmentedControlItem value="split">Split</SegmentedControlItem>
        <SegmentedControlItem value="unified">Unified</SegmentedControlItem>
      </SegmentedControl>
      <SegmentedControl aria-label="Small" size="small" defaultValue="split">
        <SegmentedControlItem value="split">Split</SegmentedControlItem>
        <SegmentedControlItem value="unified">Unified</SegmentedControlItem>
      </SegmentedControl>
    </div>
  );
}
