import { ProgressBar } from '@/components/base/progress/progress';

export function States() {
  return (
    <div className="flex w-80 flex-col gap-6">
      <ProgressBar label="Not started" value={0} />
      <ProgressBar label="Uploading screenshots" value={64} />
      <ProgressBar label="Done" value={100} />
      <ProgressBar label="Indexing the workspace" isIndeterminate />
    </div>
  );
}

export function Sizes() {
  return (
    <div className="flex w-80 flex-col gap-6">
      <ProgressBar aria-label="Small" value={40} size="sm" />
      <ProgressBar aria-label="Medium" value={40} />
      <ProgressBar aria-label="Large" value={40} size="lg" />
      <ProgressBar aria-label="Small busy" isIndeterminate size="sm" />
      <ProgressBar aria-label="Large busy" isIndeterminate size="lg" />
    </div>
  );
}

export function Description() {
  return (
    <div className="flex w-80 flex-col gap-6">
      <ProgressBar
        label="Uploading Q3-report.pdf"
        value={64}
        description="12.4 MB of 19.3 MB"
      />
      <ProgressBar
        label="Preparing export"
        isIndeterminate
        description="This can take a minute"
      />
      <ProgressBar
        label="Storage"
        value={30}
        showValueLabel={false}
        description="3 GB of 10 GB used"
      />
    </div>
  );
}
