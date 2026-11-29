import { Notification } from '@/components/base/notification/notification';
import { Force } from '../../reference/Force';

export function States() {
  return (
    <div className="flex w-[400px] flex-col gap-3">
      <Notification
        className="shadow-none!"
        dismissible={false}
        title="Nothing scheduled"
        description="Routines you make show here."
      />
      <Notification
        className="shadow-none!"
        dismissible={false}
        status="information"
        title="A new version is ready"
        timestamp="2m ago"
        description="Restart Bica to update."
      />
      <Notification
        className="shadow-none!"
        dismissible={false}
        status="success"
        title="Pull request merged"
      />
      <Notification
        className="shadow-none!"
        dismissible={false}
        status="error"
        title="Couldn't push"
        description="The remote has commits you don't. Pull first."
        actions={[{ label: 'Details' }, { label: 'Retry' }]}
      />
    </div>
  );
}

export function Dismissible() {
  return (
    <div className="flex w-[400px] flex-col gap-3">
      <Notification
        className="shadow-none!"
        status="information"
        title="A new version is ready"
        description="Restart Bica to update."
      />
      <Force state="hover" target="button">
        <Notification
          className="shadow-none!"
          status="success"
          title="Pull request merged"
        />
      </Force>
      <Force state="focus" target="button">
        <Notification
          className="shadow-none!"
          status="error"
          title="Couldn't push"
        />
      </Force>
    </div>
  );
}
