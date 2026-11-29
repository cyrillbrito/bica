import { CheckboxGroup } from 'react-aria-components';
import { Checkbox } from '@/components/base/checkbox/checkbox';
import { Force } from '../../reference/Force';

export function States() {
  return (
    <div className="grid grid-cols-2 gap-x-8 sm:grid-cols-3 gap-y-3">
      <Checkbox>Rest</Checkbox>
      <Force state="hover">
        <Checkbox>Hover</Checkbox>
      </Force>
      <Force state="focus">
        <Checkbox>Focus</Checkbox>
      </Force>
      <Checkbox defaultSelected>Checked</Checkbox>
      <Force state="hover">
        <Checkbox defaultSelected>Checked hover</Checkbox>
      </Force>
      <Checkbox isIndeterminate>Indeterminate</Checkbox>
      <Checkbox isDisabled>Disabled</Checkbox>
      <Checkbox isDisabled defaultSelected>
        Disabled checked
      </Checkbox>
    </div>
  );
}

export function Group() {
  return (
    <CheckboxGroup
      defaultValue={['done']}
      aria-label="Notify me"
      className="flex flex-col gap-2.5"
    >
      <Checkbox value="done">When a session finishes</Checkbox>
      <Checkbox value="question">When a session asks a question</Checkbox>
      <Checkbox value="failed">When a session fails</Checkbox>
    </CheckboxGroup>
  );
}
