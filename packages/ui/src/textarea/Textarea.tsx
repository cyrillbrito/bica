// BoardUI's textarea (https://www.boardui.com/components/textarea, MIT):
// Input's filled frame and states over several lines, three lines tall at
// rest with a vertical grab handle, or growing with its text when
// `autoResize` is on. The behavior is UI SDK's Textarea: the Field wiring,
// auto resize, and an optional submit shortcut.
//
// Departures: BoardUI's Textarea takes `label`, `hint`, and a character
// count and draws them itself; here the label and hint are Field's parts,
// and there is no count yet. BoardUI caps auto resize with `maxRows`; ours
// stops at ten lines, since UI SDK bounds it with CSS.
import { Textarea as Root } from '@ui-sdk/solid/textarea';
import { omit } from 'solid-js';

import { fieldFrame, fieldText, type InputSize } from '../input/Input';

const SIZE: Record<InputSize, string> = {
  medium: 'p-2',
  small: 'px-1.5 py-2',
};

export function Textarea(
  props: Omit<Parameters<typeof Root>[0], 'class' | 'size'> & {
    size?: InputSize;
    /** The grab handle. Off while `autoResize` is on. */
    resize?: 'none' | 'vertical';
    class?: string;
  },
) {
  const rest = omit(props, 'class', 'size', 'resize');
  return (
    <div
      class={[
        'h-max cursor-text flex-col',
        fieldFrame,
        SIZE[props.size ?? 'medium'],
        props.class,
      ]}
    >
      <Root
        rows={3}
        {...rest}
        class={[
          'block w-full pe-1',
          fieldText,
          props.autoResize
            ? 'max-h-50 min-h-15 resize-none'
            : props.resize === 'none'
              ? 'resize-none'
              : 'resize-y',
        ]}
      />
    </div>
  );
}
