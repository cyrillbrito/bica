import { Chip } from '@/components/base/badges/chip';

const colors = [
  'orange',
  'lime',
  'rose',
  'yellow',
  'cyan',
  'blue',
  'purple',
  'neutral',
  'gray',
  'soft',
] as const;

export function States() {
  return (
    <div className="grid grid-cols-3 items-center justify-items-center gap-3">
      {colors.map((color) => (
        <>
          <Chip color={color}>Running</Chip>
          <Chip color={color} variant="subtle">
            $24.00
          </Chip>
          <Chip color={color} variant="caption">
            Owner
          </Chip>
        </>
      ))}
    </div>
  );
}
