// A labelled text field that checks what you type, after the address field
// of affectUI's Integration Settings, drawn with BoardUI's input and its
// label and hint parts: a check draws in at the end once the value looks
// right, and an error turns the field red with the reason under it. Errors
// wait until you leave the field, or `touched` says a submit was tried. The
// behavior is UI SDK's Field and Input: the label names the input, the hint
// or the error describes it, and an error sets `aria-invalid`.
//
// Departure: BoardUI's input has no check of its own; this composes its parts.
import type { JSX } from '@solidjs/web';
import { Show, createSignal } from 'solid-js';

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '../field/Field';
import { DrawnCheckIcon, type Icon } from '../icons/icons';
import { Input } from '../input/Input';

/** What a field says about its value: an error blocks, a note only hints. */
export type Check = { error?: string; note?: string; ok?: boolean };

// The check in the input's trailing slot, in the running color.
const Okay: Icon = (props) => (
  <span class="swap-in shrink-0 text-running">
    <DrawnCheckIcon class={props?.class} />
  </span>
);

export function TextField(props: {
  label: JSX.Element;
  hint?: JSX.Element;
  value: string;
  onInput: (value: string) => void;
  check?: (value: string) => Check;
  touched?: boolean;
  type?: 'text' | 'url' | 'password';
  placeholder?: string;
  required?: boolean;
  autofocus?: boolean;
  class?: string;
}) {
  const [left, setLeft] = createSignal(false, { name: 'textFieldLeft' });
  const result = (): Check =>
    props.value.trim() && props.check ? props.check(props.value) : {};
  const error = () =>
    (left() || props.touched) && props.value.trim()
      ? result().error
      : undefined;
  return (
    <Field invalid={error() ? true : undefined} class={props.class}>
      <FieldLabel>{props.label}</FieldLabel>
      <Input
        type={props.type ?? 'text'}
        value={props.value}
        placeholder={props.placeholder}
        required={props.required}
        autofocus={props.autofocus}
        autocomplete="off"
        spellcheck={false}
        trailingIcon={result().ok && !result().error ? Okay : undefined}
        onValueChange={(value: string) => props.onInput(value)}
        onBlur={() => setLeft(true)}
      />
      <Show
        when={error()}
        fallback={
          <Show when={result().note ?? props.hint}>
            <FieldDescription>{result().note ?? props.hint}</FieldDescription>
          </Show>
        }
      >
        <FieldError match>{error()}</FieldError>
      </Show>
    </Field>
  );
}
