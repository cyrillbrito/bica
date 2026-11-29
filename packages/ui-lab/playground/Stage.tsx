import type { Story } from './stories';

// Centres a story on the page background. The playground's frames and the
// screenshot test both draw stories through it, so they look the same.
export function Stage(props: { story: Story }) {
  return (
    <div class="grid min-h-dvh place-items-center p-6 font-ui text-ui">
      {props.story()}
    </div>
  );
}
