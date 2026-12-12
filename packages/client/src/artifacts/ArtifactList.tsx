import { For, Show } from 'solid-js';

import { buttonClass } from '@bica/ui/button/Button';
import { ChatNewIcon, PagesIcon } from '@bica/ui/icons/icons';
import { paths } from '../router';
import Empty from '../ui/Empty';
import { listClass, rowClass } from '../ui/PageBody';
import { age, clockTime } from '../ui/time';
import { artifactHref, useArtifacts } from './artifacts';

/** Every artifact, newest first: its title and when it last changed. */
export default function ArtifactList() {
  const artifacts = useArtifacts();
  return (
    <Show
      when={artifacts().list.length}
      fallback={
        <Empty
          class="py-12"
          icon={<PagesIcon />}
          title="No artifacts yet"
          action={
            <a
              href={paths()}
              class={buttonClass({ variant: 'secondary', size: 'small' })}
            >
              <ChatNewIcon />
              <span class="px-0.5">New session</span>
            </a>
          }
        >
          Ask any session for a report, like “a dashboard of this week’s
          commits”, and the page it builds shows up here.
        </Empty>
      }
    >
      <ul class={listClass}>
        <For each={artifacts().list} keyed={(a) => a.name}>
          {(a) => (
            <li>
              <a
                href={artifactHref(a().name)}
                title={`${a().name}.html`}
                class={[
                  rowClass,
                  'items-center transition-colors hover:bg-hover',
                ]}
              >
                <span class="min-w-0 flex-1 truncate text-body-medium">
                  {a().title}
                </span>
                <time
                  class="shrink-0 text-caption-1-regular text-muted tabular-nums"
                  datetime={new Date(a().updated).toISOString()}
                  title={clockTime(a().updated)}
                >
                  {age(a().updated)}
                </time>
              </a>
            </li>
          )}
        </For>
      </ul>
    </Show>
  );
}
