import { createSignal } from 'solid-js';

import { Button } from '@bica/ui/button/Button';
import { Dialog } from './Dialog';

type Question = {
  title: string;
  message: string;
  action: string;
  resolve: (yes: boolean) => void;
};

let dialog: HTMLDialogElement | undefined;
const [question, setQuestion] = createSignal<Question>();

/**
 * Asks a yes or no question in a dialog. The native apps' web view ignores
 * `window.confirm()` and answers false at once, so Bica never calls it.
 */
export function confirmAction(opts: {
  title: string;
  message: string;
  action: string;
}): Promise<boolean> {
  question()?.resolve(false);
  return new Promise((resolve) => {
    setQuestion({ ...opts, resolve });
    dialog?.showModal();
  });
}

/** The one dialog `confirmAction` opens; mounted once in App. */
export default function Confirm() {
  const answer = (yes: boolean) => {
    const q = question();
    setQuestion(undefined);
    q?.resolve(yes);
    dialog?.close();
  };
  return (
    <Dialog
      ref={(el) => (dialog = el)}
      title={question()?.title}
      onClose={() => answer(false)}
      footer={
        <>
          <Button size="small" variant="ghost" onClick={() => answer(false)}>
            Cancel
          </Button>
          <Button
            size="small"
            variant="danger"
            autofocus
            onClick={() => answer(true)}
          >
            {question()?.action}
          </Button>
        </>
      }
    >
      <p class="p-4 text-pretty">{question()?.message}</p>
    </Dialog>
  );
}
