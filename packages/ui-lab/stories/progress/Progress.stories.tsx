import { Progress } from '@bica/ui/progress/Progress';

export function States() {
  return (
    <div class="flex w-80 flex-col gap-6">
      <Progress label="Not started" value={0} />
      <Progress label="Uploading screenshots" value={64} />
      <Progress label="Done" value={100} />
      <Progress label="Indexing the workspace" isIndeterminate />
    </div>
  );
}

export function Sizes() {
  return (
    <div class="flex w-80 flex-col gap-6">
      <Progress aria-label="Small" value={40} size="sm" />
      <Progress aria-label="Medium" value={40} />
      <Progress aria-label="Large" value={40} size="lg" />
      <Progress aria-label="Small busy" isIndeterminate size="sm" />
      <Progress aria-label="Large busy" isIndeterminate size="lg" />
    </div>
  );
}

export function Description() {
  return (
    <div class="flex w-80 flex-col gap-6">
      <Progress
        label="Uploading Q3-report.pdf"
        value={64}
        description="12.4 MB of 19.3 MB"
      />
      <Progress
        label="Preparing export"
        isIndeterminate
        description="This can take a minute"
      />
      <Progress
        label="Storage"
        value={30}
        showValueLabel={false}
        description="3 GB of 10 GB used"
      />
    </div>
  );
}
