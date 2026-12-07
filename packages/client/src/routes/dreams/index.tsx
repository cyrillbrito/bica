import { Title } from '@solidjs/meta';
import { onSettled } from 'solid-js';

import ProposalList from '../../dreams/ProposalList';
import TopBar from '../../app/TopBar';
import { MoonIcon } from '../../ui/icons';
import { setNoPanels } from '../../ui/layout';

/** What dreams propose, to apply or dismiss (docs/dreams.md). They belong to no workspace, so no side panel. */
export default function DreamsPage() {
  onSettled(() => {
    setNoPanels(true);
    return () => setNoPanels(false);
  });
  return (
    <>
      <Title>Dreams</Title>
      <TopBar>
        <span class="text-muted">
          <MoonIcon />
        </span>
        <h1 class="font-semibold">Dreams</h1>
      </TopBar>
      <ProposalList />
    </>
  );
}
