// BoardUI's radio (https://www.boardui.com/components/radio, MIT): a white
// circle with a hairline edge that fades into the blue gradient around a
// white dot that grows in. The behavior is UI SDK's RadioGroup: one tab stop,
// arrows move and check, and the group joins a form and takes a Field's label
// as its name.
//
// Departures: UI SDK's radio is the circle itself, a button, where React
// Aria's is a label around a hidden input, so the circle is the focus target
// and the label wraps it.
import type { JSX } from '@solidjs/web';
import { Radio as Root, RadioGroup as Group } from '@ui-sdk/solid/radio';
import { omit } from 'solid-js';

export function RadioGroup(
  props: Omit<Parameters<typeof Group>[0], 'class'> & { class?: string },
) {
  const rest = omit(props, 'class');
  return <Group {...rest} class={['flex flex-col gap-2', props.class]} />;
}

export function Radio(
  props: Omit<Parameters<typeof Root>[0], 'class' | 'children'> & {
    children: JSX.Element;
    class?: string;
  },
) {
  const rest = omit(props, 'class', 'children');
  return (
    <label
      class={[
        'inline-flex cursor-pointer items-center gap-2 select-none has-data-disabled:cursor-not-allowed has-data-disabled:opacity-50',
        props.class,
      ]}
    >
      <Root
        {...rest}
        class="group/dot relative flex size-4 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        <span class="absolute inset-0 rounded-full border border-control-line bg-surface shadow-control transition-opacity duration-200 group-data-checked/dot:opacity-0" />
        <span class="absolute inset-0 rounded-full bg-linear-to-b from-accent to-accent-fill shadow-[inset_0_0_0_1px_var(--color-accent),inset_0_2px_0_0_#ffffff40] transition-opacity duration-200 not-group-data-checked/dot:opacity-0" />
        <span class="absolute top-1/2 left-1/2 size-1.5 -translate-1/2 rounded-full bg-on-fill transition-[scale,opacity] duration-200 not-group-data-checked/dot:scale-0 not-group-data-checked/dot:opacity-0" />
      </Root>
      <span class="text-body-medium text-fg">{props.children}</span>
    </label>
  );
}
