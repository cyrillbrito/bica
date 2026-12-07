import { Title } from '@solidjs/meta';
import { useNavigate, type RouteProps } from '@solidjs/router';
import { Show, createMemo, onSettled } from 'solid-js';

import PatchView from '../../dreams/PatchView';
import ProposalActions from '../../dreams/ProposalActions';
import ProposalMeta from '../../dreams/ProposalMeta';
import { useProposals } from '../../dreams/dreams';
import TopBar from '../../app/TopBar';
import { paths } from '../../router';
import Empty from '../../ui/Empty';
import { MoonIcon } from '../../ui/icons';
import { setNoPanels } from '../../ui/layout';

/** One proposal: its message and why over its whole diff, full size. */
export default function ProposalPage(props: RouteProps<'/dreams/:id'>) {
  const proposals = useProposals();
  const navigate = useNavigate();
  const p = createMemo(
    () => proposals().find((o) => o.id === props.params.id),
    { name: 'proposal' },
  );
  onSettled(() => {
    setNoPanels(true);
    return () => setNoPanels(false);
  });
  const back = () => navigate(String(paths.dreams()));
  return (
    <Show
      when={p()}
      fallback={
        <>
          <TopBar />
          <Empty
            icon={<MoonIcon />}
            title="Proposal not found"
            action={
              <a
                href={String(paths.dreams())}
                class="text-fg underline underline-offset-2"
              >
                All proposals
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
              class="shrink-0 text-muted hover:text-fg"
              title="All proposals"
            >
              <MoonIcon />
            </a>
            <h1 class="truncate font-semibold">{p().message}</h1>
          </TopBar>
          <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-line">
            <div class="flex flex-col gap-3 border-b border-line px-3 py-3 sm:flex-row sm:items-start">
              <div class="flex min-w-0 flex-1 flex-col gap-1">
                <p class="[overflow-wrap:anywhere]">{p().why}</p>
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
