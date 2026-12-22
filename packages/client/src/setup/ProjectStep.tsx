import {
  For,
  Loading,
  Show,
  createEffect,
  createMemo,
  createSignal,
} from 'solid-js';

import { isOwnProject } from '@bica/shared/projects';
import { openProjectPicker } from '../projects/ProjectPicker';
import {
  addProject,
  createProject,
  currentTarget,
  resolveTarget,
  setCurrentTarget,
  suggestProjects,
  useProjects,
} from '../projects/projects';
import Alert from '../ui/Alert';
import { errorText } from '../ui/errors';
import { Button } from '@bica/ui/button/Button';
import { FolderIcon, FolderOpenIcon, PlusIcon } from '@bica/ui/icons/icons';
import { OptionList, optionClass } from '@bica/ui/option/Option';
import { TextField } from '@bica/ui/text-field/TextField';
import { age } from '@bica/ui/time/time';
import { Done, StepBody } from './parts';

/** The user's own project the home page would start in, if there is one. */
export function usePickedProject() {
  const projects = useProjects();
  return createMemo(
    () => {
      const project = resolveTarget(projects(), currentTarget())?.project;
      return project && isOwnProject(project) ? project : undefined;
    },
    { name: 'setupProject' },
  );
}

export default function ProjectStep() {
  const project = usePickedProject();
  const [choosing, setChoosing] = createSignal(false, {
    name: 'setupChoosing',
  });
  const [naming, setNaming] = createSignal(false, { name: 'setupNaming' });
  const [name, setName] = createSignal('', { name: 'setupProjectName' });
  const [error, setError] = createSignal('', { name: 'setupProjectError' });
  const suggested = createMemo(() => suggestProjects(), {
    name: 'setupSuggestions',
  });

  // The folder browser picks a project on its own.
  const picked = createMemo(() => project()?.id, { name: 'setupProjectId' });
  createEffect(
    () => picked(),
    () => {
      setChoosing(false);
      setNaming(false);
    },
    { defer: true },
  );

  const use = async (adding: Promise<string>) => {
    setError('');
    try {
      setCurrentTarget({ projectId: await adding });
      setChoosing(false);
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <StepBody
      title="What do you want to work on?"
      about="Pick a folder with your code, or start something new. You can add more later."
    >
      <Show
        when={!choosing() && project()}
        fallback={
          <Loading>
            <OptionList class="rounded-card border border-line bg-surface shadow-raised">
              <For each={suggested().repos}>
                {(r) => (
                  <button
                    type="button"
                    class={optionClass}
                    title={r.path}
                    onClick={() => use(addProject(r.path))}
                  >
                    <FolderIcon class="size-4 shrink-0 text-muted" />
                    <span class="shrink-0 truncate font-medium">{r.name}</span>
                    {/* rtl so a long path is cut at the start; bdi keeps its slashes in order. */}
                    <span class="min-w-0 flex-1 truncate text-left text-meta text-muted [direction:rtl]">
                      <bdi>{r.path}</bdi>
                    </span>
                    <span class="shrink-0 text-meta text-muted">
                      {age(r.usedAt)}
                    </span>
                  </button>
                )}
              </For>
              <button
                type="button"
                class={optionClass}
                onClick={openProjectPicker}
              >
                <FolderOpenIcon class="size-4 shrink-0 text-muted" />
                Choose another folder…
              </button>
              <button
                type="button"
                class={optionClass}
                aria-expanded={naming() ? 'true' : 'false'}
                onClick={() => setNaming(!naming())}
              >
                <PlusIcon class="size-4 shrink-0 text-muted" />
                New project…
              </button>
            </OptionList>
            <Show when={naming()}>
              <form
                class="flex flex-col gap-2 appear"
                onSubmit={(e) => {
                  e.preventDefault();
                  void use(createProject(suggested().codeFolder, name()));
                }}
              >
                <TextField
                  label="Project name"
                  value={name()}
                  onInput={setName}
                  autofocus
                  hint={`Makes a new folder with git in ${suggested().codeFolder}`}
                />
                <div class="flex justify-end">
                  <Button
                    type="submit"
                    size="small"
                    variant="soft"
                    disabled={!name().trim()}
                  >
                    Create
                  </Button>
                </div>
              </form>
            </Show>
          </Loading>
        }
      >
        {(p) => (
          <Done
            action={
              <Button
                variant="ghost"
                size="small"
                onClick={() => setChoosing(true)}
              >
                Pick another
              </Button>
            }
          >
            {p().name} is ready
          </Done>
        )}
      </Show>
      <Show when={error()}>
        <Alert>{error()}</Alert>
      </Show>
    </StepBody>
  );
}
