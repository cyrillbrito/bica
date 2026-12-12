import { Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import Chevron from '@bica/ui/chevron/Chevron';
import { AlertIcon } from '@bica/ui/icons/icons';
import { CopyButton } from '@bica/ui/copy-button/CopyButton';
import { readError } from './errors';
import Summary from '@bica/ui/summary/Summary';

/**
 * An error the user should read: what failed and, ideally, why. A message
 * that carries a raw response, such as `403 {"error":…}`, shows its readable
 * line, with the response pretty printed in a fold below.
 */
export default function Alert(props: {
  children: JSX.Element;
  class?: string;
}) {
  const read = () =>
    typeof props.children === 'string' ? readError(props.children) : null;
  return (
    <div
      class={[
        'flex min-w-0 gap-2 rounded-card border border-danger/20 bg-danger/8 px-2.5 py-2 text-meta text-danger-ink',
        props.class,
      ]}
      role="alert"
    >
      <AlertIcon class="mt-px size-3.5" />
      <div class="min-w-0 flex-1">
        <p class="text-pretty whitespace-pre-wrap wrap-anywhere">
          {read()?.message ?? props.children}
        </p>
        <Show when={read()?.details}>
          {(details) => (
            <details class="group/alert expand mt-1">
              <Summary class="w-fit text-meta">
                <Chevron class="group-open/alert:rotate-90" />
                Full response
              </Summary>
              <div class="relative mt-1">
                <pre class="rounded-md border border-line bg-bg px-2.5 py-2 pr-8 font-mono text-code whitespace-pre-wrap wrap-anywhere text-muted md:max-h-60 md:overflow-auto md:overscroll-contain">
                  {details()}
                </pre>
                <CopyButton
                  title="Copy response"
                  text={() => details()}
                  class="absolute top-1 right-1 text-muted"
                />
              </div>
            </details>
          )}
        </Show>
      </div>
    </div>
  );
}
