import { Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import Chevron from './Chevron';
import { CopyButton } from './CopyButton';
import { readError } from './errors';
import Summary from './Summary';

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
        'min-w-0 rounded-lg bg-danger/10 px-2.5 py-2 text-meta text-danger',
        props.class,
      ]}
      role="alert"
    >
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
  );
}
