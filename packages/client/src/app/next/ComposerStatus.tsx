import type { JSX } from '@solidjs/web';
import { Loading, Show } from 'solid-js';

import { Folder3Icon, GitBranchIcon } from '@bica/ui/icons/icons';
import { useCurrentWorkspace } from '../../projects/projects';

/**
 * The line under the composer in BoardUI's AI chat: where the session runs
 * on the left, how full its context is on the right. It takes the context
 * chip out of the header, next to the prompt it's about.
 */
export default function ComposerStatus(props: { context?: JSX.Element }) {
  const current = useCurrentWorkspace();
  return (
    <div class="flex h-8 items-center gap-3 px-2 text-caption-1-regular text-muted">
      <Loading>
        <Show when={current()}>
          {(c) => (
            <>
              <Show when={c().workspace.branch}>
                {(b) => (
                  <span class="flex min-w-0 items-center gap-1">
                    <GitBranchIcon class="size-3.5 shrink-0" />
                    <span class="truncate font-mono">{b()}</span>
                  </span>
                )}
              </Show>
              <span class="flex min-w-0 items-center gap-1">
                <Folder3Icon class="size-3.5 shrink-0" />
                <span class="truncate">{c().project.name}</span>
              </span>
            </>
          )}
        </Show>
      </Loading>
      <span class="flex-1" />
      {props.context}
    </div>
  );
}
