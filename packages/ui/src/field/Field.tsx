// BoardUI's field parts (https://www.boardui.com/components/input, MIT): the
// label and hint text of BoardUI's input, a medium label over the control
// with a red asterisk when required, and a small grey hint under it that
// turns red with an error, 4px apart. The wiring is UI SDK's Field: the label
// names the control, the description and a showing error describe it, and
// errors wait for a submit unless `invalid` is set.
//
// Departures: BoardUI's label can carry an info icon for a tooltip, which
// isn't here yet. FieldSet, FieldLegend, and FieldGroup are ours: BoardUI
// has no fieldset.
import {
  Field as Root,
  FieldDescription as Description,
  FieldError as ErrorPart,
  FieldGroup as Group,
  FieldLabel as Label,
  FieldLegend as Legend,
  FieldSet as SetPart,
} from '@ui-sdk/solid/field';
import type { JSX } from '@solidjs/web';
import { omit, Show } from 'solid-js';

type Styled<P> = Omit<P, 'class'> & { class?: string };

export function Field(props: Styled<Parameters<typeof Root>[0]>) {
  const rest = omit(props, 'class');
  return (
    <Root
      {...rest}
      class={[
        'group/field flex h-max w-full min-w-0 flex-col items-start gap-1',
        props.class,
      ]}
    />
  );
}

/** Names the control. A required control adds BoardUI's red asterisk. */
export function FieldLabel(
  props: Styled<Omit<Parameters<typeof Label>[0], 'children'>> & {
    children?: JSX.Element;
  },
) {
  const rest = omit(props, 'class', 'children');
  return (
    <Label
      {...rest}
      class={[
        'flex cursor-default items-center gap-0.5 text-body-medium text-fg',
        props.class,
      ]}
    >
      {(state) => (
        <>
          {props.children}
          {/* Hidden, so the asterisk stays out of the control's name. */}
          <Show when={state.required}>
            <span aria-hidden="true" class="text-body-medium text-danger">
              *
            </span>
          </Show>
        </>
      )}
    </Label>
  );
}

export function FieldDescription(
  props: Styled<Parameters<typeof Description>[0]>,
) {
  const rest = omit(props, 'class');
  return (
    <Description
      {...rest}
      class={['pt-px text-caption-1-medium text-muted', props.class]}
    />
  );
}

/** Shows while the field is invalid; empty, it says the browser's message. */
export function FieldError(props: Styled<Parameters<typeof ErrorPart>[0]>) {
  const rest = omit(props, 'class');
  return (
    <ErrorPart
      {...rest}
      class={['pt-px text-caption-1-medium text-danger', props.class]}
    />
  );
}

/** A native fieldset: a legend names the group, and `disabled` disables it all. */
export function FieldSet(props: Styled<Parameters<typeof SetPart>[0]>) {
  const rest = omit(props, 'class');
  return (
    <SetPart
      {...rest}
      class={['m-0 flex min-w-0 flex-col gap-3 border-0 p-0', props.class]}
    />
  );
}

export function FieldLegend(props: Styled<Parameters<typeof Legend>[0]>) {
  const rest = omit(props, 'class');
  return (
    <Legend
      {...rest}
      class={['mb-3 p-0 text-ui font-semibold text-fg', props.class]}
    />
  );
}

export function FieldGroup(props: Styled<Parameters<typeof Group>[0]>) {
  const rest = omit(props, 'class');
  return <Group {...rest} class={['flex flex-col gap-4', props.class]} />;
}
