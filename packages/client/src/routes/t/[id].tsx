import { Title } from '@solidjs/meta';
import { useNavigate, type RouteProps } from '@solidjs/router';
import { For, Show, createMemo } from 'solid-js';

import ParentStrip from '../../orchestration/ParentStrip';
import TerminalView from '../../terminals/TerminalView';
import TopBar from '../../app/TopBar';
import { Button } from '../../ui/Button';
import Empty from '../../ui/Empty';
import { Tag, tagClass } from '../../ui/Tag';
import { RestoreIcon, CloseIcon, TerminalIcon } from '../../ui/icons';
import { toast } from '../../ui/Toast';
import { useProjects, workspaceName } from '../../projects/projects';
import { useSessions } from '../../sessions/sessions';
import {
  detachTerminal,
  removeTerminal,
  restartTerminal,
  useRex,
  useTerminals,
} from '../../terminals/terminals';
import { paths } from '../../router';

export default function TerminalPage(props: RouteProps<'/t/:id'>) {
  const navigate = useNavigate();
  const terminals = useTerminals();
  const rex = useRex();
  const projects = useProjects();
  const sessions = useSessions();
  const info = createMemo(
    () => terminals().find((t) => t.id === props.params.id),
    { name: 'terminalInfo' },
  );
  const where = () => {
    const t = info();
    const project = projects().find((p) => p.id === t?.projectId);
    return t && project ? workspaceName(project, t.cwd) : undefined;
  };
  const parent = () =>
    sessions().find((s) => s.id === info()?.parent) ?? undefined;

  const close = async (id: string) => {
    await removeTerminal(id);
    navigate(paths());
  };

  const restart = async (id: string) => {
    try {
      navigate(paths.t(await restartTerminal(id))(), { replace: true });
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <Show
      when={info()}
      fallback={
        <>
          <TopBar />
          <Show
            when={rex()}
            fallback={
              <Empty icon={<TerminalIcon />} title="Rex isn't running">
                Terminals run in Rex. Open the Rex app, and this one comes back
                as it was.
              </Empty>
            }
          >
            <Empty icon={<TerminalIcon />} title="Terminal closed">
              It's no longer running or listed. Open another from a workspace's
              menu in the sidebar.
            </Empty>
          </Show>
        </>
      }
    >
      {(t) => (
        <>
          <Title>{t().title}</Title>
          <TopBar
            actions={
              <>
                <Button
                  size="md"
                  title="A fresh shell in its place, which runs its first command again"
                  onClick={() => void restart(t().id)}
                >
                  <RestoreIcon /> Restart
                </Button>
                <Button
                  size="md"
                  title="End it and what runs in it, and remove it from the list"
                  onClick={() => void close(t().id)}
                >
                  <CloseIcon /> Close
                </Button>
              </>
            }
          >
            <h1 class="truncate font-semibold">{t().title}</h1>
            {/* The sidebar's calm status tags: green while it runs, red on a failing exit. */}
            <Tag
              tone={
                t().status === 'running'
                  ? 'running'
                  : t().exitCode
                    ? 'danger'
                    : 'neutral'
              }
            >
              {t().status === 'running'
                ? 'Running'
                : `Exited ${t().exitCode ?? ''}`.trim()}
            </Tag>
            {/* Its listening ports, on the host this page came from. */}
            <For each={t().ports}>
              {(port) => (
                <a
                  class={[tagClass('neutral'), 'hover:text-fg']}
                  href={`${location.protocol}//${location.hostname}:${port}`}
                  target="_blank"
                  rel="noreferrer"
                  title={`Open port ${port} in a new tab`}
                >
                  :{port}
                </a>
              )}
            </For>
            <Show when={where()}>
              <span class="truncate text-meta text-muted max-md:hidden">
                {where()}
              </span>
            </Show>
          </TopBar>
          <Show when={t().parent}>
            <div class="border-t border-line bg-panel px-2">
              <ParentStrip
                parent={parent()}
                detachTitle="Take it from its session: it's yours, and archiving the session leaves it open"
                onDetach={() => void detachTerminal(t().id)}
              />
            </div>
          </Show>
          {/* Keyed: another terminal gets a fresh screen. */}
          <Show when={t().id} keyed>
            {(id) => (
              <div class="flex min-h-0 flex-1 flex-col border-t border-line">
                <TerminalView id={id} />
              </div>
            )}
          </Show>
        </>
      )}
    </Show>
  );
}
