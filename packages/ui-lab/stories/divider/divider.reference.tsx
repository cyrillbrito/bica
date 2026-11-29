import { Divider } from '@/components/base/divider/divider';

const variants = ['single', 'double', 'fill'] as const;

export function States() {
  return (
    <div className="flex w-80 flex-col gap-6">
      {variants.map((variant) => (
        <>
          <Divider variant={variant} />
          <Divider variant={variant}>Or</Divider>
          <Divider variant={variant} align="start">
            Earlier this week
          </Divider>
          <Divider variant={variant} align="end">
            3 archived
          </Divider>
        </>
      ))}
    </div>
  );
}
