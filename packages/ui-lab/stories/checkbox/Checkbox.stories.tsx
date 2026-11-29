import { Force } from '../../playground/Force';
import { Checkbox, CheckboxGroup } from '@bica/ui/checkbox/Checkbox';

export function States() {
  return (
    <div class="grid grid-cols-2 gap-x-8 sm:grid-cols-3 gap-y-3">
      <Checkbox>Rest</Checkbox>
      <Force state="hover">
        <Checkbox>Hover</Checkbox>
      </Force>
      <Force state="focus">
        <Checkbox>Focus</Checkbox>
      </Force>
      <Checkbox defaultChecked>Checked</Checkbox>
      <Force state="hover">
        <Checkbox defaultChecked>Checked hover</Checkbox>
      </Force>
      <Checkbox defaultChecked="indeterminate">Indeterminate</Checkbox>
      <Checkbox disabled>Disabled</Checkbox>
      <Checkbox disabled defaultChecked>
        Disabled checked
      </Checkbox>
    </div>
  );
}

export function Group() {
  return (
    <CheckboxGroup name="notify" defaultValue={['done']} aria-label="Notify me">
      <Checkbox value="done">When a session finishes</Checkbox>
      <Checkbox value="question">When a session asks a question</Checkbox>
      <Checkbox value="failed">When a session fails</Checkbox>
    </CheckboxGroup>
  );
}
