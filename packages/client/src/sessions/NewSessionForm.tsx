import { useNavigate } from '@solidjs/router';
import { Show, createMemo, onCleanup } from 'solid-js';

import type { WorkspaceRef } from '@bica/shared/protocol';
import { workspaceHref } from '../files/files';
import { openProjectPicker } from '../projects/ProjectPicker';
import ProjectSelect from '../projects/ProjectSelect';
import WorkspaceSelect from '../projects/WorkspaceSelect';
import StartComposer from './StartComposer';
import { Button } from '@bica/ui/button/Button';
import { Strip } from '@bica/ui/strip/Strip';
import { ProviderIcon } from '@bica/ui/icons/icons';
import { useTopicWhenReady } from '../socket/socket';
import { paths } from '../router';
import {
  CHATS_ID,
  currentTarget,
  resolveTarget,
  setCurrentTarget,
  useProjects,
  type Target,
} from '../projects/projects';

/**
 * The composer for a new session, with its project and folder pickers.
 * `at` is the workspace page's folder: it is picked, and picking another
 * moves to that one's page, or home for a new worktree.
 */
export default function NewSessionForm(props: { at?: WorkspaceRef }) {
  const navigate = useNavigate();
  const projects = useProjects();
  // Undefined until the catalog lands, so the line never flashes on load.
  const catalog = useTopicWhenReady('models', () => ({}));
  const noModels = () => catalog()?.models.length === 0;
  const target = createMemo(
    () => resolveTarget(projects(), props.at ?? currentTarget()),
    { name: 'newSessionTarget' },
  );
  // Each visit starts in the main folder: a new worktree or an existing one
  // is picked for one session, not kept for the next.
  onCleanup(() => {
    if (props.at) return;
    const t = currentTarget();
    if (t && (t.worktree || t.cwd))
      setCurrentTarget({ projectId: t.projectId });
  });

  const pick = (next: Target) => {
    const r = props.at && resolveTarget(projects(), next);
    if (r && !r.worktree)
      return navigate(
        workspaceHref({ projectId: r.project.id, cwd: r.workspace.path }),
      );
    setCurrentTarget(next);
    if (props.at) navigate(paths());
  };

  return (
    <Show
      when={target()}
      fallback={
        <Button
          size="small"
          class="mx-auto"
          variant="primary"
          onClick={openProjectPicker}
        >
          Add a project to start
        </Button>
      }
    >
      {(t) => {
        const chat = () => t().project.id === CHATS_ID;
        return (
          <div class="flex flex-col gap-2">
            <Show when={noModels()}>
              <Strip
                icon={<ProviderIcon />}
                label="Connect a provider to start"
                action={
                  <a
                    class="text-meta text-accent-ink hover:underline"
                    href={paths.settings('providers')()}
                  >
                    Settings → Providers
                  </a>
                }
              />
            </Show>
            <StartComposer
              target={{
                projectId: t().project.id,
                cwd: t().workspace.path,
                worktree: chat() || t().worktree,
              }}
              draft={props.at ? `new:${props.at.cwd}` : 'new'}
              bottom={
                <div class="flex min-h-8 min-w-0 flex-wrap items-center gap-1 px-1 pt-0.5">
                  <ProjectSelect
                    project={t().project}
                    onChange={pick}
                    onAdd={openProjectPicker}
                  />
                  {/* A bot's workspace holds many repos: no worktrees. */}
                  <Show when={t().project.git && !chat() && !t().project.bot}>
                    <WorkspaceSelect
                      project={t().project}
                      workspace={t().workspace}
                      worktree={t().worktree}
                      onChange={pick}
                    />
                  </Show>
                </div>
              }
            />
          </div>
        );
      }}
    </Show>
  );
}
