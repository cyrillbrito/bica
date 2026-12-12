import { TextField, type Check } from '@bica/ui/text-field/TextField';
import { createSignal } from 'solid-js';

function check(value: string): Check {
  return value.length < 20 ? { error: 'Too short for a key' } : { ok: true };
}

/** Ours only: BoardUI's input has no check of its own. */
export function States() {
  const [empty, setEmpty] = createSignal('');
  const [valid, setValid] = createSignal('sk-ant-0123456789abcdefghij');
  const [wrong, setWrong] = createSignal('sk-ant-01');
  return (
    <div class="flex w-80 max-w-full flex-col gap-5">
      <TextField
        label="API key"
        hint="Saved on the server."
        value={empty()}
        onInput={setEmpty}
        check={check}
      />
      <TextField
        label="API key"
        value={valid()}
        onInput={setValid}
        check={check}
      />
      <TextField
        label="API key"
        value={wrong()}
        onInput={setWrong}
        check={check}
        touched
      />
    </div>
  );
}
