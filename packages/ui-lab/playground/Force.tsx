import type { JSX } from '@solidjs/web';

export type ForcedState = 'hover' | 'active' | 'focus';

// Shows its children in a state the pointer or keyboard would give them, for
// stories that draw every state at once. theme.css makes `hover:`,
// `active:`, and `focus-visible:` match `data-force` on an ancestor.
export function Force(props: {
  state: ForcedState | `${ForcedState} ${ForcedState}`;
  children: JSX.Element;
}) {
  return (
    <div data-force={props.state} class="contents">
      {props.children}
    </div>
  );
}
