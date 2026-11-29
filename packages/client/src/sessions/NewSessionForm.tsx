import { Show, createMemo, onCleanup } from 'solid-js';

import { openProjectPicker } from '../projects/ProjectPicker';
import ProjectSelect from '../projects/ProjectSelect';
import WorkspaceSelect from '../projects/WorkspaceSelect';
import StartComposer from './StartComposer';
import { Button } from '../ui/Button';
import {
  CHATS_ID,
  currentTarget,
  resolveTarget,
  setCurrentTarget,
  useProjects,
} from '../projects/projects';

/** The composer for a new session, with its project and folder pickers. */
export default function NewSessionForm() {
  const projects = useProjects();
  const target = createMemo(() => resolveTarget(projects(), currentTarget()), {
    name: 'homeTarget',
  });
  // Each visit starts in the main folder: a new worktree or an existing one
  // is picked for one session, not kept for the next.
  onCleanup(() => {
    const t = currentTarget();
    if (t && (t.worktree || t.cwd))
      setCurrentTarget({ projectId: t.projectId });
  });

  return (
    <Show
      when={target()}
      fallback={
        <Button class="mx-auto" variant="primary" onClick={openProjectPicker}>
          Add a project to start
        </Button>
      }
    >
      {(t) => {
        const chat = () => t().project.id === CHATS_ID;
        return (
          <div class="flex flex-col gap-2">
            <StartComposer
              target={{
                projectId: t().project.id,
                cwd: t().workspace.path,
                worktree: chat() || t().worktree,
              }}
              draft="new"
            />
            <div class="flex min-w-0 flex-wrap items-center gap-2 px-1">
              <ProjectSelect
                project={t().project}
                onChange={setCurrentTarget}
                onAdd={openProjectPicker}
              />
              {/* A bot's workspace holds many repos: no worktrees. */}
              <Show when={t().project.git && !chat() && !t().project.bot}>
                <WorkspaceSelect
                  project={t().project}
                  workspace={t().workspace}
                  worktree={t().worktree}
                  onChange={setCurrentTarget}
                />
              </Show>
            </div>
          </div>
        );
      }}
    </Show>
  );
}
