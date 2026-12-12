import { Title } from '@solidjs/meta';

import ProposalList from '../../dreams/ProposalList';
import TopBar from '../../app/TopBar';
import PageBody from '@bica/ui/page/PageBody';
import PageHeader from '@bica/ui/page/PageHeader';

/** What dreams propose, to apply or dismiss (docs/dreams.md). */
export default function DreamsPage() {
  return (
    <>
      <Title>Dreams</Title>
      <TopBar bare />
      <PageBody>
        <PageHeader
          title="Dreams"
          description="Each night, Bica reads the day’s sessions and proposes small fixes to your instructions."
        />
        <ProposalList />
      </PageBody>
    </>
  );
}
