import { For, Loading, Show } from 'solid-js';

import {
  CHATS_ID,
  currentTarget,
  resolveTarget,
  useProjects,
} from '../projects/projects';
import { useTopicWhenReady } from '../socket/socket';
import { OptionList, optionClass } from '@bica/ui/option/Option';
import { editDraft } from './drafts';
import { useSessions } from './sessions';

const IN_PROJECT = [
  'Explain how this project is put together',
  'Find a small bug and suggest a fix',
  'Check the web for newer versions of our main packages',
];
const IN_CHAT = [
  'Compare the latest Bun and Node releases',
  'Build a small web page that shows the time in five cities',
];

/**
 * First prompts to try, on the home page until there is a session. A click
 * writes one into the composer, so it can be changed before it's sent.
 */
export default function Starters() {
  return (
    <Loading>
      <List />
    </Loading>
  );
}

function List() {
  const sessions = useSessions();
  const projects = useProjects();
  const catalog = useTopicWhenReady('models', () => ({}));
  const show = () => !sessions().length && !!catalog()?.models.length;
  const prompts = () => {
    const target = resolveTarget(projects(), currentTarget());
    return target && target.project.id !== CHATS_ID ? IN_PROJECT : IN_CHAT;
  };
  return (
    <Show when={show()}>
      <OptionList role="group" label="Prompts to try" class="appear">
        <For each={prompts()}>
          {(prompt) => (
            <button
              type="button"
              class={[optionClass, 'text-muted hover:text-fg']}
              onClick={() => {
                editDraft('new', () => ({ text: prompt }));
                document
                  .querySelector<HTMLTextAreaElement>('main textarea')
                  ?.focus();
              }}
            >
              {prompt}
            </button>
          )}
        </For>
      </OptionList>
    </Show>
  );
}
