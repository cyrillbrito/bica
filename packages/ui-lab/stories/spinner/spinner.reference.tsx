import { Spinner } from '@/components/base/spinner/spinner';

export function Sizes() {
  return (
    <div className="flex items-center gap-6">
      <Spinner size="xs" />
      <Spinner size="sm" />
      <Spinner />
      <Spinner size="lg" />
      <Spinner size="xl" />
    </div>
  );
}

export function Track() {
  return (
    <div className="flex items-center gap-6">
      <Spinner size="lg" />
      <Spinner size="lg" track={false} />
      <Spinner
        size="lg"
        aria-label="Uploading"
        className="text-text-secondary"
      />
    </div>
  );
}
