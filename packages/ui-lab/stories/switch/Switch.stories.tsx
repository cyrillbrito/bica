import { For } from 'solid-js';

import { Force } from '../../playground/Force';
import { Switch, type SwitchSize } from '@bica/ui/switch/Switch';

const SIZES: SwitchSize[] = ['sm', 'md', 'lg'];

export function States() {
  return (
    <div class="flex flex-col gap-6">
      <For each={SIZES}>
        {(size) => (
          <div class="grid grid-cols-2 gap-x-8 sm:grid-cols-3 gap-y-3">
            <Switch size={size}>Off</Switch>
            <Switch size={size} defaultChecked>
              On
            </Switch>
            <Force state="hover">
              <Switch size={size}>Hover</Switch>
            </Force>
            <Force state="hover active">
              <Switch size={size} defaultChecked>
                Pressed
              </Switch>
            </Force>
            <Switch size={size} disabled>
              Disabled
            </Switch>
            <Switch size={size} disabled defaultChecked>
              Disabled on
            </Switch>
          </div>
        )}
      </For>
      <Force state="focus">
        <Switch>Focus</Switch>
      </Force>
    </div>
  );
}

export function Rectangle() {
  return (
    <div class="flex flex-col gap-6">
      <For each={SIZES}>
        {(size) => (
          <div class="grid grid-cols-2 gap-x-8 sm:grid-cols-3 gap-y-3">
            <Switch size={size} shape="rectangle">
              Off
            </Switch>
            <Switch size={size} shape="rectangle" defaultChecked>
              On
            </Switch>
            <Force state="hover">
              <Switch size={size} shape="rectangle">
                Hover
              </Switch>
            </Force>
            <Force state="hover active">
              <Switch size={size} shape="rectangle" defaultChecked>
                Pressed
              </Switch>
            </Force>
            <Switch size={size} shape="rectangle" disabled>
              Disabled
            </Switch>
            <Switch size={size} shape="rectangle" disabled defaultChecked>
              Disabled on
            </Switch>
          </div>
        )}
      </For>
      <Force state="focus">
        <Switch shape="rectangle">Focus</Switch>
      </Force>
    </div>
  );
}
