import { Title } from '@solidjs/meta';
import { useNavigate, type RouteProps } from '@solidjs/router';
import { Show, createMemo } from 'solid-js';

import { buttonClass } from '@bica/ui/button/Button';
import PatchView from '../../dreams/PatchView';
import ProposalActions from '../../dreams/ProposalActions';
import ProposalMeta from '../../dreams/ProposalMeta';
import { useProposals } from '../../dreams/dreams';
import TopBar from '../../app/TopBar';
import { paths } from '../../router';
import Empty from '@bica/ui/empty/Empty';
import { MoonIcon } from '@bica/ui/icons/icons';

/** One proposal: its message and why over its whole diff, full size. */
export default function ProposalPage(props: RouteProps<'/dreams/:id'>) {
  const proposals = useProposals();
  const navigate = useNavigate();
  const p = createMemo(
    () => proposals().find((o) => o.id === props.params.id),
    { name: 'proposal' },
  );
  const back = () => navigate(String(paths.dreams()));
  return (
    <Show
      when={p()}
      fallback={
        <>
          <Title>Proposal not found</Title>
          <TopBar />
          <Empty
            icon={<MoonIcon />}
            title="Proposal not found"
            action={
              <a
                href={String(paths.dreams())}
                class={buttonClass({
                  plain: true,
                  variant: 'secondary',
                  size: 'small',
                })}
              >
                <span class="px-0.5">Back to Dreams</span>
              </a>
            }
          >
            It was applied or dismissed.
          </Empty>
        </>
      }
    >
      {(p) => (
        <>
          <Title>{p().message}</Title>
          <TopBar>
            <a
              href={String(paths.dreams())}
              class="shrink-0 text-muted transition-colors hover:text-fg max-sm:hidden"
            >
              Dreams
            </a>
            <span class="shrink-0 text-faint max-sm:hidden" aria-hidden="true">
              /
            </span>
            <h1>{p().message}</h1>
          </TopBar>
          <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div class="flex flex-col gap-3 border-b border-line px-3 pt-1 pb-4 sm:flex-row sm:items-start">
              <div class="flex min-w-0 flex-1 flex-col gap-1">
                <p class="text-pretty [overflow-wrap:anywhere]">{p().why}</p>
                <ProposalMeta p={p()} />
              </div>
              <ProposalActions p={p()} done={back} />
            </div>
            <PatchView patch={p().patch} />
          </div>
        </>
      )}
    </Show>
  );
}
