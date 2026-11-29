import { Force } from '../../playground/Force';
import { Alert } from '@bica/ui/alert/Alert';

export function States() {
  return (
    <div class="flex w-[400px] flex-col gap-3">
      <Alert
        title="Nothing scheduled"
        description="Routines you make show here."
      />
      <Alert
        status="information"
        title="A new version is ready"
        timestamp="2m ago"
        description="Restart Bica to update."
      />
      <Alert status="success" title="Pull request merged" />
      <Alert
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
    <div class="flex w-[400px] flex-col gap-3">
      <Alert
        dismissible
        status="information"
        title="A new version is ready"
        description="Restart Bica to update."
      />
      <Force state="hover">
        <Alert dismissible status="success" title="Pull request merged" />
      </Force>
      <Force state="focus">
        <Alert dismissible status="error" title="Couldn't push" />
      </Force>
    </div>
  );
}

/** Ours only: BoardUI's notification has no warning. */
export function Warning() {
  return (
    <div class="flex w-[400px] flex-col gap-3">
      <Alert
        status="warning"
        title="Context is almost full"
        description="Compact the session or start a new one."
      />
    </div>
  );
}
