import { Counter } from '@bica/ui/counter/Counter';

export function Colors() {
  return (
    <div class="flex items-center gap-3">
      <Counter>4</Counter>
      <Counter>34m</Counter>
      <Counter color="primary">152</Counter>
    </div>
  );
}
