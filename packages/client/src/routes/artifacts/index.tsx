import { Title } from '@solidjs/meta';

import ArtifactList from '../../artifacts/ArtifactList';
import TopBar from '../../app/TopBar';
import PageBody from '../../ui/PageBody';
import PageHeader from '../../ui/PageHeader';

/** Every artifact (docs/artifacts.md). */
export default function ArtifactsPage() {
  return (
    <>
      <Title>Artifacts</Title>
      <TopBar bare />
      <PageBody>
        <PageHeader
          title="Artifacts"
          description="Report pages your agents built: dashboards, explainers, comparisons."
        />
        <ArtifactList />
      </PageBody>
    </>
  );
}
