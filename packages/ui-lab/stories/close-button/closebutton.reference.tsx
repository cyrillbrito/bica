import { CloseButton } from '@/components/base/buttons/close-button';
import { Force } from '../../reference/Force';

export function States() {
  return (
    <div className="grid grid-cols-4 items-center justify-items-center gap-4">
      {(['2xs', 'xs', 'sm', 'md'] as const).map((size) => (
        <>
          <CloseButton size={size} aria-label="Close" />
          <Force state="hover">
            <CloseButton size={size} aria-label="Close" />
          </Force>
          <Force state="hover active">
            <CloseButton size={size} aria-label="Close" />
          </Force>
          <CloseButton size={size} aria-label="Close" disabled />
        </>
      ))}
      <Force state="focus">
        <CloseButton aria-label="Close" />
      </Force>
    </div>
  );
}
