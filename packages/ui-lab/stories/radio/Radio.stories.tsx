import { Force } from '../../playground/Force';
import { Radio, RadioGroup } from '@bica/ui/radio/Radio';

export function States() {
  return (
    <div class="grid grid-cols-2 gap-x-8 sm:grid-cols-3 gap-y-3">
      <RadioGroup aria-label="Rest">
        <Radio value="a">Rest</Radio>
      </RadioGroup>
      <RadioGroup aria-label="Hover">
        <Force state="hover">
          <Radio value="a">Hover</Radio>
        </Force>
      </RadioGroup>
      <RadioGroup aria-label="Focus">
        <Force state="focus">
          <Radio value="a">Focus</Radio>
        </Force>
      </RadioGroup>
      <RadioGroup aria-label="Checked" defaultValue="a">
        <Radio value="a">Checked</Radio>
      </RadioGroup>
      <RadioGroup aria-label="Disabled" disabled>
        <Radio value="a">Disabled</Radio>
      </RadioGroup>
      <RadioGroup aria-label="Disabled checked" disabled defaultValue="a">
        <Radio value="a">Disabled checked</Radio>
      </RadioGroup>
    </div>
  );
}

export function Group() {
  return (
    <RadioGroup name="model" defaultValue="fast" aria-label="Model">
      <Radio value="default">Default model</Radio>
      <Radio value="fast">Fast model</Radio>
      <Radio value="local">Local model</Radio>
      <Radio value="off" disabled>
        Off
      </Radio>
    </RadioGroup>
  );
}
