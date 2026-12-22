import { Show } from 'solid-js';

import { SignInPanel, useAttempt } from '../models/Accounts';
import { answer, cancelSignIn, signIn, useAccounts } from '../models/models';
import Alert from '../ui/Alert';
import { Button } from '@bica/ui/button/Button';
import { Done, StepBody } from './parts';

export default function WebStep() {
  const data = useAccounts();
  const { failed, attempt } = useAttempt();
  const exa = () => data().accounts.find((a) => a.tool);
  const running = () =>
    data().signIn?.account === exa()?.id ? data().signIn : undefined;

  return (
    <StepBody
      title="Let agents search the web"
      about="Recommended. Agents look up docs and current versions through Exa. It works without a key up to a low limit, and a free key raises it."
    >
      <Show when={exa()}>
        {(a) => (
          <Show
            when={!a().status}
            fallback={<Done>Your Exa key is saved</Done>}
          >
            <Show
              when={running()}
              fallback={
                <div>
                  <Button
                    variant="primary"
                    size="small"
                    onClick={() => attempt(signIn(a().id, 'api_key'))}
                  >
                    Add a free key
                  </Button>
                </div>
              }
            >
              {(run) => (
                <SignInPanel
                  class=""
                  signIn={run()}
                  account={a()}
                  onAnswer={(id, value) => attempt(answer(id, value))}
                  onCancel={() => attempt(cancelSignIn())}
                />
              )}
            </Show>
          </Show>
        )}
      </Show>
      <Show when={failed()}>{(message) => <Alert>{message()}</Alert>}</Show>
    </StepBody>
  );
}
