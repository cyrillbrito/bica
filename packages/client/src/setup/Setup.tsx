import { useNavigate } from '@solidjs/router';
import { Loading, Match, Switch, createSignal } from 'solid-js';

import { cancelSignIn, useAccounts } from '../models/models';
import { paths } from '../router';
import { Button } from '@bica/ui/button/Button';
import ProjectStep, { usePickedProject } from './ProjectStep';
import ProviderStep from './ProviderStep';
import WebStep from './WebStep';
import { setSetupLeft } from './setup-left';

const LAST = 2;

/**
 * Three questions, one at a time: which model, whether to add a key for the
 * web, and which project. Each is saved as it's answered and can be skipped.
 */
export default function Setup() {
  return (
    <Loading>
      <Steps />
    </Loading>
  );
}

function Steps() {
  const navigate = useNavigate();
  const accounts = useAccounts();
  const project = usePickedProject();
  const [step, setStep] = createSignal(0, { name: 'setupStep' });
  const done = () =>
    [
      accounts().accounts.some((a) => a.status && !a.tool),
      accounts().accounts.some((a) => a.status && a.tool),
      !!project(),
    ][step()];

  const go = (to: number) => {
    // A sign-in left open would wait in Settings.
    if (accounts().signIn) void cancelSignIn().catch(() => {});
    if (to <= LAST) return void setStep(to);
    setSetupLeft(true);
    navigate(paths());
  };

  return (
    <>
      <div class="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4">
        <div class="m-auto w-full max-w-[560px] py-8">
          <Switch>
            <Match when={step() === 0}>
              <ProviderStep />
            </Match>
            <Match when={step() === 1}>
              <WebStep />
            </Match>
            <Match when={step() === 2}>
              <ProjectStep />
            </Match>
          </Switch>
        </div>
      </div>
      <footer class="grid shrink-0 grid-cols-3 items-center border-t border-line px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <div>
          <Button
            variant="ghost"
            size="small"
            class={step() === 0 && 'invisible'}
            onClick={() => go(step() - 1)}
          >
            Back
          </Button>
        </div>
        <span class="text-center text-meta text-muted">
          Step {step() + 1} of {LAST + 1}
        </span>
        <div class="flex justify-end">
          <Button
            variant={done() ? 'primary' : 'ghost'}
            size="small"
            onClick={() => go(step() + 1)}
          >
            {!done() ? 'Skip' : step() === LAST ? 'Open Bica' : 'Continue'}
          </Button>
        </div>
      </footer>
    </>
  );
}
