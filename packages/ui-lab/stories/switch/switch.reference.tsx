import { Switch } from '@/components/base/switch/switch';
import { Force } from '../../reference/Force';

const SIZES = ['sm', 'md', 'lg'] as const;

export function States() {
  return (
    <div className="flex flex-col gap-6">
      {SIZES.map((size) => (
        <div
          key={size}
          className="grid grid-cols-2 gap-x-8 sm:grid-cols-3 gap-y-3"
        >
          <Switch size={size}>Off</Switch>
          <Switch size={size} defaultSelected>
            On
          </Switch>
          <Force state="hover">
            <Switch size={size}>Hover</Switch>
          </Force>
          <Force state="hover active">
            <Switch size={size} defaultSelected>
              Pressed
            </Switch>
          </Force>
          <Switch size={size} isDisabled>
            Disabled
          </Switch>
          <Switch size={size} isDisabled defaultSelected>
            Disabled on
          </Switch>
        </div>
      ))}
      <Force state="focus">
        <Switch>Focus</Switch>
      </Force>
    </div>
  );
}

export function Rectangle() {
  return (
    <div className="flex flex-col gap-6">
      {SIZES.map((size) => (
        <div
          key={size}
          className="grid grid-cols-2 gap-x-8 sm:grid-cols-3 gap-y-3"
        >
          <Switch size={size} shape="rectangle">
            Off
          </Switch>
          <Switch size={size} shape="rectangle" defaultSelected>
            On
          </Switch>
          <Force state="hover">
            <Switch size={size} shape="rectangle">
              Hover
            </Switch>
          </Force>
          <Force state="hover active">
            <Switch size={size} shape="rectangle" defaultSelected>
              Pressed
            </Switch>
          </Force>
          <Switch size={size} shape="rectangle" isDisabled>
            Disabled
          </Switch>
          <Switch size={size} shape="rectangle" isDisabled defaultSelected>
            Disabled on
          </Switch>
        </div>
      ))}
      <Force state="focus">
        <Switch shape="rectangle">Focus</Switch>
      </Force>
    </div>
  );
}
