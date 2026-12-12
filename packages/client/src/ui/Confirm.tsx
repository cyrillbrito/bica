import { createSignal } from 'solid-js';

import { Button } from '@bica/ui/button/Button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@bica/ui/dialog/Dialog';

type Question = {
  title: string;
  message: string;
  action: string;
  resolve: (yes: boolean) => void;
};

const [question, setQuestion] = createSignal<Question>();
// What the dialog shows, kept while it closes after an answer.
const [shown, setShown] = createSignal<Omit<Question, 'resolve'>>();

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
  setShown(opts);
  return new Promise((resolve) => setQuestion({ ...opts, resolve }));
}

/** The one dialog `confirmAction` opens; mounted once in App. */
export default function Confirm() {
  let yes: HTMLButtonElement | undefined;
  const answer = (ok: boolean) => {
    const q = question();
    setQuestion(undefined);
    q?.resolve(ok);
  };
  return (
    <Dialog open={!!question()} onOpenChange={(o) => !o && answer(false)}>
      <DialogContent size="sm" initialFocus={() => yes}>
        <DialogHeader
          title={shown()?.title}
          description={shown()?.message}
          showCloseButton={false}
        />
        <DialogFooter>
          <Button
            size="small"
            variant="secondary"
            onClick={() => answer(false)}
          >
            Cancel
          </Button>
          <Button
            ref={(el: HTMLButtonElement) => (yes = el)}
            size="small"
            variant="danger"
            onClick={() => answer(true)}
          >
            {shown()?.action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
