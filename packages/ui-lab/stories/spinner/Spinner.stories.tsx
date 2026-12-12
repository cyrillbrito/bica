import { Spinner } from '@bica/ui/spinner/Spinner';

export function Sizes() {
  return (
    <div class="flex items-center gap-6">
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
    <div class="flex items-center gap-6">
      <Spinner size="lg" />
      <Spinner size="lg" class="text-fg" />
      <Spinner size="lg" aria-label="Uploading" class="text-muted" />
    </div>
  );
}
