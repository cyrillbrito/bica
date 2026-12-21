import { Show, createEffect, createMemo } from 'solid-js';
import type { JSX } from '@solidjs/web';

import { answer as answerPrompt, cancelSignIn } from './models';
import { useSignInFlow } from './sign-in-flow';
import { SignInPanel } from './Accounts';
import { useTopicWhenReady } from '../socket/socket';
import { errorText } from '../ui/errors';
import { paths } from '../router';
import { toast } from '@bica/ui/toast/Toast';
import { Button, buttonClass } from '@bica/ui/button/Button';

/**
 * The actions of an error about an expired sign-in: Sign in again runs the
 * sign-in right here, then `onSignedIn` resends the turn. Without an
 * account to sign in to, it falls back to a link to Providers.
 */
export default function SignInAgain(props: {
  // The error's text, which starts with the provider's name.
  message: string;
  // More actions for the same row, such as Retry.
  children?: JSX.Element;
  onSignedIn?: () => void;
}) {
  const data = useTopicWhenReady('accounts', () => ({}));
  const attempt = (action: Promise<unknown>) =>
    void action.catch((e) =>
      toast.error({ title: "Couldn't sign in", description: errorText(e) }),
    );
  const flow = useSignInFlow(data, attempt);

  // The account the error is about: the one marked expired, among those of
  // the provider the error names when it names one.
  const account = createMemo(
    () => {
      const plans = (data()?.accounts ?? []).filter(
        (a) => !a.tool && a.status?.type === 'oauth',
      );
      const named = plans.filter((a) => props.message.startsWith(a.name));
      return (
        named.find((a) => a.expired) ?? plans.find((a) => a.expired) ?? named[0]
      );
    },
    { name: 'expiredAccount' },
  );
  const running = () => {
    const run = data()?.signIn;
    return run && run.account === account()?.id ? run : undefined;
  };

  // A sign-in started here counts as done once its run ends with the
  // account signed in and no longer expired. Cancel drops it.
  let started: string | undefined;
  let seen = false;
  createEffect(
    () => {
      const list = data()?.accounts ?? [];
      const id = started;
      return {
        running: !!data()?.signIn && data()?.signIn?.account === id,
        account: list.find((a) => a.id === id),
      };
    },
    ({ running, account }) => {
      if (!started) return;
      if (running) return void (seen = true);
      if (!seen || !account?.status || account.expired) return;
      started = undefined;
      seen = false;
      if (props.onSignedIn) props.onSignedIn();
      else toast.success(`Signed in to ${account.name} again`);
    },
  );

  return (
    <>
      <div class="mt-2 flex flex-wrap gap-2">
        <Show
          when={account()}
          fallback={
            <a
              href={`${paths.settings()}#providers`}
              class={buttonClass({
                plain: true,
                variant: 'secondary',
                size: 'xs',
              })}
            >
              Open Providers
            </a>
          }
        >
          {(a) => (
            <Button
              variant="primary"
              size="xs"
              loading={!!running() && !running()?.error}
              onClick={() => {
                started = a().id;
                seen = false;
                flow.start(a().id, 'oauth');
              }}
            >
              Sign in again
            </Button>
          )}
        </Show>
        {props.children}
      </div>
      <Show when={running()}>
        {(run) => (
          <div class="mt-2">
            <SignInPanel
              class=""
              signIn={run()}
              account={account()!}
              onAnswer={(id, value) => {
                flow.answered();
                attempt(answerPrompt(id, value));
              }}
              onCancel={() => {
                started = undefined;
                attempt(cancelSignIn());
              }}
            />
          </div>
        )}
      </Show>
    </>
  );
}
