import {
  SegmentedControl,
  SegmentedControlItem,
} from '@/components/base/segmented-control/segmented-control';
import { Force } from '../../reference/Force';

export function States() {
  return (
    <div className="flex flex-col items-start gap-3">
      <SegmentedControl aria-label="Rest" defaultSelectedKeys={['week']}>
        <SegmentedControlItem id="day">Day</SegmentedControlItem>
        <SegmentedControlItem id="week">Week</SegmentedControlItem>
        <SegmentedControlItem id="month">Month</SegmentedControlItem>
      </SegmentedControl>
      <SegmentedControl aria-label="Hover" defaultSelectedKeys={['week']}>
        <SegmentedControlItem id="day">Day</SegmentedControlItem>
        <SegmentedControlItem id="week">Week</SegmentedControlItem>
        <Force state="hover">
          <SegmentedControlItem id="month">Month</SegmentedControlItem>
        </Force>
      </SegmentedControl>
      <SegmentedControl aria-label="Focus" defaultSelectedKeys={['week']}>
        <SegmentedControlItem id="day">Day</SegmentedControlItem>
        <Force state="focus">
          <SegmentedControlItem id="week">Week</SegmentedControlItem>
        </Force>
        <SegmentedControlItem id="month">Month</SegmentedControlItem>
      </SegmentedControl>
      <SegmentedControl
        aria-label="Disabled item"
        defaultSelectedKeys={['week']}
      >
        <SegmentedControlItem id="day">Day</SegmentedControlItem>
        <SegmentedControlItem id="week">Week</SegmentedControlItem>
        <SegmentedControlItem id="month" isDisabled>
          Month
        </SegmentedControlItem>
      </SegmentedControl>
      <SegmentedControl
        aria-label="Disabled"
        defaultSelectedKeys={['week']}
        isDisabled
      >
        <SegmentedControlItem id="day">Day</SegmentedControlItem>
        <SegmentedControlItem id="week">Week</SegmentedControlItem>
        <SegmentedControlItem id="month">Month</SegmentedControlItem>
      </SegmentedControl>
    </div>
  );
}

export function Variants() {
  return (
    <div className="flex flex-col items-start gap-3">
      <SegmentedControl aria-label="Solid" defaultSelectedKeys={['monthly']}>
        <SegmentedControlItem id="weekly">Weekly</SegmentedControlItem>
        <SegmentedControlItem id="monthly">Monthly</SegmentedControlItem>
        <SegmentedControlItem id="yearly">Yearly</SegmentedControlItem>
      </SegmentedControl>
      <SegmentedControl
        aria-label="Plain"
        variant="plain"
        defaultSelectedKeys={['monthly']}
      >
        <SegmentedControlItem id="weekly">Weekly</SegmentedControlItem>
        <SegmentedControlItem id="monthly">Monthly</SegmentedControlItem>
        <Force state="hover">
          <SegmentedControlItem id="yearly">Yearly</SegmentedControlItem>
        </Force>
      </SegmentedControl>
    </div>
  );
}
