import { Title } from '@solidjs/meta';

import ScheduleList from '../schedules/ScheduleList';
import TopBar from '../app/TopBar';
import PageBody from '@bica/ui/page/PageBody';
import PageHeader from '@bica/ui/page/PageHeader';

/** Every schedule (docs/schedules.md). */
export default function SchedulesPage() {
  return (
    <>
      <Title>Schedules</Title>
      <TopBar bare />
      <PageBody>
        <PageHeader
          title="Schedules"
          description="Prompts that run later, once or on a repeat."
        />
        <ScheduleList />
      </PageBody>
    </>
  );
}
