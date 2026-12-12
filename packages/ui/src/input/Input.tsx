// BoardUI's input (https://www.boardui.com/components/input, MIT): a filled
// grey field with no border, a grey inset ring on hover and a darker one
// while focused, a red wash when invalid, a paler fill when disabled, and
// optional icons at either end, in BoardUI's two sizes. The behavior is UI
// SDK's Input in an InputGroup: a Field names and describes it, pressing the
// frame focuses it, and the clear button empties it, as Escape does, and
// hands focus back.
//
// Departures: BoardUI's Input takes `label` and `hint` and draws them
// itself; here they are Field's parts (FieldLabel, FieldDescription), as UI
// SDK splits them. BoardUI has no clear button; ours sits in its trailing
// icon's slot as a 20px close button. On a touch screen the text is 16px,
// below which iOS zooms in.
import { Input as Root, InputClear, InputGroup } from '@ui-sdk/solid/input';
import { omit, Show } from 'solid-js';

import { CloseGlyph, closeButtonClass } from '../close-button/CloseButton';
import { type Icon } from '../icons/icons';

/** BoardUI's names: 36 and 32px. */
export type InputSize = 'medium' | 'small';

const SIZE: Record<InputSize, string> = {
  medium: 'h-max p-2',
  small: 'h-8 px-1.5 py-2',
};

/**
 * The field's frame, around the element that holds the text: Input's group,
 * and the box around Textarea's textarea. Its own text color is the icons'.
 */
export const fieldFrame = [
  'relative flex w-full min-w-0 rounded-card bg-field text-faint ring-2 ring-transparent ring-inset',
  'transition-[background-color,box-shadow,color] duration-150',
  // Hover and focus ring only an editable, valid field; focus wins.
  'not-has-disabled:not-has-aria-invalid:not-focus-within:hover:ring-line-strong',
  'not-has-disabled:not-has-aria-invalid:focus-within:ring-line-active not-has-disabled:not-has-aria-invalid:focus-visible:ring-line-active',
  'has-disabled:cursor-not-allowed has-disabled:bg-field-disabled has-disabled:text-field-disabled-icon',
  'has-aria-invalid:bg-field-error has-aria-invalid:text-field-error-icon',
].join(' ');

/** The text's own classes, shared by Input's input and Textarea's textarea. */
export const fieldText = [
  'm-0 min-w-0 border-0 bg-transparent p-0 ps-1 text-start outline-none',
  'font-ui text-body-regular text-fg touch:text-read touch:leading-5',
  'placeholder:text-field-placeholder focus:placeholder:text-fg focus-visible:placeholder:text-fg',
  'disabled:cursor-not-allowed disabled:text-field-disabled-ink disabled:placeholder:text-field-disabled-ink',
  'aria-invalid:placeholder:text-field-error-placeholder',
].join(' ');

type RootProps = Parameters<typeof Root>[0];

export function Input(
  props: Omit<RootProps, 'class' | 'size'> & {
    size?: InputSize;
    /** Drawn at the start of the field. */
    leadingIcon?: Icon;
    /** Drawn at the end of the field. */
    trailingIcon?: Icon;
    /** Shows a clear button while there's text, in place of `trailingIcon`. Name it in `clearLabel`. */
    clearable?: boolean;
    clearLabel?: string;
    class?: string;
  },
) {
  const rest = omit(
    props,
    'size',
    'leadingIcon',
    'trailingIcon',
    'clearable',
    'clearLabel',
    'class',
  );
  return (
    <InputGroup
      class={[
        'cursor-text items-center',
        fieldFrame,
        SIZE[props.size ?? 'medium'],
        props.class,
      ]}
    >
      <div class="flex w-full min-w-0 items-center gap-2">
        <div class="flex min-w-0 flex-1 items-center gap-0.5">
          <Show when={props.leadingIcon}>
            {(Leading) => <>{Leading()({ class: 'size-5' })}</>}
          </Show>
          <Root {...rest} class={['flex-1', fieldText]} />
        </div>
        <Show
          when={props.clearable}
          fallback={
            <Show when={props.trailingIcon}>
              {(Trailing) => <>{Trailing()({ class: 'size-5' })}</>}
            </Show>
          }
        >
          <InputClear
            aria-label={props.clearLabel ?? 'Clear'}
            class={closeButtonClass('xs')}
          >
            <CloseGlyph size="xs" />
          </InputClear>
        </Show>
      </div>
    </InputGroup>
  );
}
