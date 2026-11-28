import {
  createEffect,
  createMemo,
  createSignal,
  lazy,
  onSettled,
  Show,
} from 'solid-js';

import { errorText } from '../ui/errors';

/** A Mermaid diagram drawn by Pele, used by `.mmd` files and ```mermaid blocks. */
// Loaded on first use, and each diagram type only once a diagram needs it.
const Mermaid = lazy(async () => {
  const pele = await import('pele/lazy');
  return {
    default: (props: { text: string; class?: string }) => {
      // Waits for the type's code, so the Loading boundary holds until it
      // can draw.
      const text = createMemo(
        async () => {
          const text = props.text;
          await pele.load(pele.detectType(text));
          return text;
        },
        { name: 'mermaidText' },
      );
      const [failed, setFailed] = createSignal<unknown>(undefined, {
        name: 'mermaidFailed',
      });
      let host!: HTMLDivElement;
      let diagram: ReturnType<typeof pele.mount> | undefined;
      createEffect(text, (text) => {
        if (diagram) diagram.update(text);
        else diagram = pele.mount(host, text, { fontSize: 14 });
        // Once a diagram drew, Pele keeps it dimmed under a later error.
        setFailed(diagram.result ? undefined : diagram.error);
      });
      onSettled(() => () => diagram?.destroy());
      return (
        <div class={['mermaid [&_svg]:mx-auto', props.class]}>
          <div ref={host} class={{ hidden: failed() !== undefined }} />
          <Show when={failed()}>
            {(error) => (
              // The source stays readable, and the error says what to ask for.
              <div>
                <pre>
                  <code>{text()}</code>
                </pre>
                <p class="font-ui text-meta text-muted">
                  Diagram didn't render:{' '}
                  {errorText(error()).split('\n')[0]!.replace(/[:.]$/, '')}.
                </p>
              </div>
            )}
          </Show>
        </div>
      );
    },
  };
});

export default Mermaid;
