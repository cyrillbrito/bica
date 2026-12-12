import { Counter } from '@/components/base/badges/counter';

export function Colors() {
  return (
    <div className="flex items-center gap-3">
      <Counter>4</Counter>
      <Counter>34m</Counter>
      <Counter color="primary">152</Counter>
    </div>
  );
}
