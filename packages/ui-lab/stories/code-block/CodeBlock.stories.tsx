import { CodeBlock } from '@bica/ui/code-block/CodeBlock';
import { CopyIcon } from '@bica/ui/icons/icons';
import { Button } from '@bica/ui/button/Button';

const PRE = 'px-3 py-2.5 font-mono text-code whitespace-pre-wrap';

/** Ours only: BoardUI draws its code tray on its docs site, not as a component. */
export function States() {
  return (
    <div class="flex w-[34rem] max-w-full flex-col gap-4">
      <CodeBlock
        label="Command"
        actions={
          <Button square variant="ghost" size="xs" title="Copy command">
            <CopyIcon />
          </Button>
        }
      >
        <pre class={PRE}>bun run checks</pre>
      </CodeBlock>
      <CodeBlock label="Error" tone="danger">
        <pre class={PRE}>error: script "checks" exited with code 1</pre>
      </CodeBlock>
      <CodeBlock>
        <pre class={PRE}>{'const tray = "grey";\nconst card = "white";'}</pre>
      </CodeBlock>
    </div>
  );
}
