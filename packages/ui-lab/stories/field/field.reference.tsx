import { Input } from '@/components/base/input/input';
import { Textarea } from '@/components/base/textarea/textarea';

export function States() {
  return (
    <div className="grid w-[min(37.5rem,calc(100vw-3rem))] grid-cols-2 max-sm:grid-cols-1 gap-x-3 gap-y-5">
      <Input
        label="Name"
        placeholder="My bot"
        hint="Shown in the sidebar and in its replies."
      />
      <Input
        label="Name"
        isRequired
        placeholder="My bot"
        hint="Shown in the sidebar and in its replies."
      />
      <Input
        label="Email"
        isInvalid
        defaultValue="ada@"
        hint="Enter an email address like ada@example.com."
      />
      <Input
        label="Branch"
        isDisabled
        defaultValue="main"
        hint="Set when the worktree was made."
      />
      <Input label="Branch" isReadOnly defaultValue="main" />
      <Input
        size="small"
        label="Small"
        placeholder="My bot"
        hint="A small field."
      />
      <Textarea
        label="Prompt"
        placeholder="Check the inbox and summarize"
        hint="What each run should do."
      />
      <Textarea
        label="Prompt"
        isRequired
        isInvalid
        defaultValue="Hi"
        hint="Write at least a sentence."
      />
    </div>
  );
}
