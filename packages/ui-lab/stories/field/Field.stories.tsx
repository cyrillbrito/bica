import { Button } from '@bica/ui/button/Button';
import { Input } from '@bica/ui/input/Input';
import { Switch } from '@bica/ui/switch/Switch';
import { Textarea } from '@bica/ui/textarea/Textarea';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@bica/ui/field/Field';

export function States() {
  return (
    <div class="grid w-[min(37.5rem,calc(100vw-3rem))] grid-cols-2 max-sm:grid-cols-1 gap-x-3 gap-y-5">
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input placeholder="My bot" />
        <FieldDescription>
          Shown in the sidebar and in its replies.
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input required placeholder="My bot" />
        <FieldDescription>
          Shown in the sidebar and in its replies.
        </FieldDescription>
      </Field>
      <Field invalid>
        <FieldLabel>Email</FieldLabel>
        <Input defaultValue="ada@" />
        <FieldError match>
          Enter an email address like ada@example.com.
        </FieldError>
      </Field>
      <Field disabled>
        <FieldLabel>Branch</FieldLabel>
        <Input defaultValue="main" />
        <FieldDescription>Set when the worktree was made.</FieldDescription>
      </Field>
      <Field>
        <FieldLabel>Branch</FieldLabel>
        <Input readonly defaultValue="main" />
      </Field>
      <Field>
        <FieldLabel>Small</FieldLabel>
        <Input size="small" placeholder="My bot" />
        <FieldDescription>A small field.</FieldDescription>
      </Field>
      <Field>
        <FieldLabel>Prompt</FieldLabel>
        <Textarea placeholder="Check the inbox and summarize" />
        <FieldDescription>What each run should do.</FieldDescription>
      </Field>
      <Field invalid>
        <FieldLabel>Prompt</FieldLabel>
        <Textarea required defaultValue="Hi" />
        <FieldError match>Write at least a sentence.</FieldError>
      </Field>
    </div>
  );
}

export function WithDescription() {
  return (
    <div class="flex w-80 flex-col gap-5">
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input required placeholder="My bot" />
        <FieldDescription>
          Shown in the sidebar and in its replies.
        </FieldDescription>
      </Field>
      <Field invalid>
        <FieldLabel>Email</FieldLabel>
        <Input type="email" defaultValue="ada@" />
        <FieldError match>
          Enter an email address like ada@example.com.
        </FieldError>
      </Field>
      <Field disabled>
        <FieldLabel>Branch</FieldLabel>
        <Input defaultValue="main" />
        <FieldDescription>Set when the worktree was made.</FieldDescription>
      </Field>
    </div>
  );
}

export function Form() {
  return (
    <form class="w-96" onSubmit={(event) => event.preventDefault()}>
      <FieldSet>
        <FieldLegend>New schedule</FieldLegend>
        <FieldGroup>
          <Field>
            <FieldLabel>Prompt</FieldLabel>
            <Textarea required placeholder="Check the inbox and summarize…" />
            <FieldError match="valueMissing">
              Write what the session should do.
            </FieldError>
          </Field>
          <Field>
            <div class="flex w-full items-center justify-between gap-4">
              <FieldLabel>Start a new session</FieldLabel>
              <Switch defaultChecked />
            </div>
            <FieldDescription>Each run gets its own session.</FieldDescription>
          </Field>
          <div class="flex justify-end gap-2">
            <Button type="reset" variant="secondary">
              Reset
            </Button>
            <Button type="submit" variant="primary">
              Save
            </Button>
          </div>
        </FieldGroup>
      </FieldSet>
    </form>
  );
}
