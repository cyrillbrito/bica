import { For, Show, createMemo, createSignal } from 'solid-js';
import { errorText, readError } from '../ui/errors';
import { toast } from '@bica/ui/toast/Toast';
import { CopyButton } from '@bica/ui/copy-button/CopyButton';
import { CodeBlock } from '@bica/ui/code-block/CodeBlock';
import { STATUS } from '@bica/ui/alert/Alert';
import Summary from '@bica/ui/summary/Summary';
import { AlertIcon } from '@bica/ui/icons/icons';
import Chevron from '@bica/ui/chevron/Chevron';
import { Button, buttonClass } from '@bica/ui/button/Button';
import { paths } from '../router';

/**
 * A failed turn: the readable reason up front, the raw response folded away.
 * The run already retried `tries` times; `onRetry` tries once more. A row
 * of the transcript like the others, not a pink card: the red title and
 * icon already say it failed.
 */
export default function ErrorReply(props: {
  text: string;
  tries?: number;
  onRetry?: () => Promise<unknown>;
}) {
  const error = createMemo(() => readError(props.text), { name: 'readError' });
  const [retrying, setRetrying] = createSignal(false, { name: 'retrying' });
  const retry = (run: () => Promise<unknown>) => {
    setRetrying(true);
    run()
      .catch((e) =>
        toast.error({ title: "Couldn't retry", description: errorText(e) }),
      )
      .finally(() => setRetrying(false));
  };
  return (
    <div class="group/err min-w-0" role="alert">
      <div class="flex items-start gap-2">
        {/* BoardUI's notification circle, small enough for a row. */}
        <span
          class={[
            'grid size-6 shrink-0 place-items-center rounded-full [&_svg]:size-3.5',
            STATUS.error.class,
          ]}
        >
          <AlertIcon />
        </span>
        <div class="min-w-0 flex-1">
          <div class="flex min-h-6 items-center text-ui font-medium text-danger-ink">
            {error().signIn
              ? 'Sign-in expired'
              : error().offline
                ? 'Connection lost'
                : error().status
                  ? `Error ${error().status}`
                  : 'Error'}
          </div>
          <p class="mt-0.5 text-ui text-pretty whitespace-pre-wrap wrap-anywhere text-fg">
            <Linked text={error().message} />
            <Show when={props.tries}>
              {(n) => <span class="text-muted"> Tried {n()} times.</span>}
            </Show>
          </p>
          <Show when={props.onRetry || error().signIn}>
            <div class="mt-2 flex flex-wrap gap-2">
              <Show when={props.onRetry}>
                {(run) => (
                  <Button
                    variant="secondary"
                    size="xs"
                    loading={retrying()}
                    onClick={() => retry(run())}
                  >
                    Retry
                  </Button>
                )}
              </Show>
              <Show when={error().signIn}>
                <a
                  href={`${paths.settings()}#providers`}
                  class={buttonClass({
                    plain: true,
                    variant: 'secondary',
                    size: 'xs',
                  })}
                >
                  Open Providers
                </a>
              </Show>
            </div>
          </Show>
          <Show when={error().details}>
            {(details) => (
              <details class="group/full expand mt-1.5 -ml-1.5">
                <Summary class="w-fit text-meta">
                  <Chevron class="group-open/full:rotate-90" />
                  Full response
                </Summary>
                <CodeBlock class="mt-1">
                  <pre class="px-2.5 py-2 font-mono text-code whitespace-pre-wrap wrap-anywhere text-muted md:max-h-80 md:overflow-auto md:overscroll-contain">
                    {details()}
                  </pre>
                </CodeBlock>
              </details>
            )}
          </Show>
        </div>
        {/* Quiet until hovered, like a reply's own actions. */}
        <CopyButton
          title="Copy error"
          text={() => props.text}
          class="-mt-0.5 -mr-1 text-muted opacity-0 transition-opacity duration-200 group-hover/err:opacity-100 focus-visible:opacity-100 touch:opacity-100"
        />
      </div>
    </div>
  );
}

function Linked(props: { text: string }) {
  const parts = () => props.text.split(/(https?:\/\/[^\s"'<>)]+)/);
  return (
    <For each={parts()} keyed={false}>
      {(part, i) =>
        i % 2 ? (
          <a
            href={part()}
            target="_blank"
            rel="noreferrer"
            class="text-accent-ink underline decoration-accent/40 underline-offset-2 hover:decoration-accent"
          >
            {part()}
          </a>
        ) : (
          <>{part()}</>
        )
      }
    </For>
  );
}
