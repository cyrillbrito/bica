import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';

import type { Account } from '@bica/shared/protocol';
import {
  ProviderLogo,
  SignInPanel,
  accountLine,
  useAttempt,
} from '../models/Accounts';
import { answer, cancelSignIn, useAccounts } from '../models/models';
import { useSignInFlow } from '../models/sign-in-flow';
import Alert from '../ui/Alert';
import { isTouch } from '../ui/layout';
import { Button } from '@bica/ui/button/Button';
import { ChevronLeftIcon } from '@bica/ui/icons/icons';
import { MenuPopoverSearch } from '@bica/ui/menu-popover/MenuPopover';
import { NoMatches, OptionList, optionClass } from '@bica/ui/option/Option';
import { matches } from '@bica/ui/text/search';
import { Done, StepBody } from './parts';

// The ones most people have, by the names they know them by.
const MAIN = [
  { id: 'anthropic', name: 'Claude', plan: 'Claude plan' },
  { id: 'openai', name: 'OpenAI', plan: 'ChatGPT plan' },
  { id: 'google', name: 'Google Gemini', plan: '' },
];

function ways(account: Account) {
  const plan = account.methods.some((m) => m.type === 'oauth');
  const key = account.methods.some((m) => m.type === 'api_key');
  return plan && key ? 'Sign in or API key' : plan ? 'Sign in' : 'API key';
}

export default function ProviderStep() {
  const data = useAccounts();
  const { failed, attempt } = useAttempt();
  const flow = useSignInFlow(data, attempt);
  const [picked, setPicked] = createSignal<string | undefined>(undefined, {
    name: 'setupProvider',
  });
  const [adding, setAdding] = createSignal(false, { name: 'setupAdding' });
  const [others, setOthers] = createSignal(false, { name: 'setupOthers' });

  const models = () => data().accounts.filter((a) => !a.tool);
  const connected = () => models().filter((a) => a.status);
  const byId = (id: string | undefined) => models().find((a) => a.id === id);
  // A sign-in running already, such as after a reload, shows its steps too.
  const running = () =>
    byId(data().signIn?.account) ? data().signIn : undefined;
  const account = createMemo(() => byId(running()?.account ?? picked()), {
    name: 'setupAccount',
  });

  const count = createMemo(() => connected().length, {
    name: 'setupConnected',
  });
  createEffect(
    () => count(),
    () => {
      setAdding(false);
      setPicked(undefined);
    },
    { defer: true },
  );

  const pick = (a: Account) => {
    setPicked(a.id);
    // One way in needs no question.
    if (a.methods.length === 1) flow.start(a.id, a.methods[0]!.type);
  };
  const back = () => {
    setPicked(undefined);
    if (running()) attempt(cancelSignIn());
  };

  return (
    <StepBody
      title="Welcome to Bica"
      about="Bica runs agents on your code. Pick where their model comes from: a plan you already pay for, or an API key."
    >
      <Show
        when={!connected().length || adding() || account()}
        fallback={
          <div class="flex flex-col gap-2">
            <For each={connected()}>
              {(a) => (
                <Done>
                  {a.name}
                  <span class="ml-2 text-meta font-normal text-muted">
                    {accountLine(a)}
                  </span>
                </Done>
              )}
            </For>
            <div>
              <Button
                variant="ghost"
                size="small"
                class="-ml-2.5"
                onClick={() => setAdding(true)}
              >
                Connect another
              </Button>
            </div>
          </div>
        }
      >
        <Show
          when={account()}
          fallback={
            <div class="flex flex-col gap-3">
              <ul class="grid gap-2 sm:grid-cols-3">
                <For each={MAIN}>
                  {(m) => (
                    <Show when={byId(m.id)}>
                      {(a) => (
                        <li>
                          <button
                            type="button"
                            class="flex w-full flex-col gap-3 rounded-card border border-line bg-surface p-3.5 text-left shadow-raised transition-colors outline-none hover:border-line-strong hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent max-sm:flex-row max-sm:items-center"
                            onClick={() => pick(a())}
                          >
                            <ProviderLogo
                              id={m.id}
                              fallback={m.name[0]}
                              class="size-5!"
                            />
                            <span class="flex flex-col">
                              <span class="font-medium">{m.name}</span>
                              <span class="text-meta text-muted">
                                {m.plan ? `${m.plan} or API key` : 'API key'}
                              </span>
                            </span>
                          </button>
                        </li>
                      )}
                    </Show>
                  )}
                </For>
              </ul>
              <Show
                when={others()}
                fallback={
                  <div>
                    <Button
                      variant="ghost"
                      size="small"
                      class="-ml-2.5"
                      onClick={() => setOthers(true)}
                    >
                      Use another provider…
                    </Button>
                  </div>
                }
              >
                <Others
                  accounts={models().filter(
                    (a) => !a.extra && !MAIN.some((m) => m.id === a.id),
                  )}
                  onPick={pick}
                />
              </Show>
            </div>
          }
        >
          {(a) => (
            <div class="flex flex-col gap-4 appear">
              <div class="-ml-4">
                <Button variant="ghost" size="small" onClick={back}>
                  <ChevronLeftIcon />
                  All providers
                </Button>
              </div>
              <div class="flex flex-col gap-1">
                <span class="flex items-center gap-2 font-medium">
                  <ProviderLogo id={a().id} fallback={null} />
                  {MAIN.find((m) => m.id === a().id)?.name ?? a().name}
                </span>
                <Show when={a().about}>
                  <p class="text-muted">{a().about}</p>
                </Show>
              </div>
              <Show
                when={running()}
                fallback={
                  <div class="flex flex-wrap gap-2">
                    <For each={a().methods}>
                      {(m, i) => (
                        <Button
                          variant={i() ? 'secondary' : 'primary'}
                          size="small"
                          onClick={() => flow.start(a().id, m.type)}
                        >
                          {m.type === 'oauth'
                            ? 'Sign in with your plan'
                            : 'Use an API key'}
                        </Button>
                      )}
                    </For>
                  </div>
                }
              >
                {(run) => (
                  <SignInPanel
                    class=""
                    signIn={run()}
                    account={a()}
                    onAnswer={(id, value) => {
                      flow.answered();
                      attempt(answer(id, value));
                    }}
                    onCancel={back}
                  />
                )}
              </Show>
            </div>
          )}
        </Show>
      </Show>
      <Show when={failed()}>{(message) => <Alert>{message()}</Alert>}</Show>
    </StepBody>
  );
}

function Others(props: {
  accounts: Account[];
  onPick: (account: Account) => void;
}) {
  let search: HTMLInputElement | undefined;
  const [query, setQuery] = createSignal('', { name: 'setupProviderQuery' });
  const found = () =>
    props.accounts
      .filter((a) => matches(query(), a.name, a.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div class="flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-raised appear">
      <MenuPopoverSearch
        ref={(el) => {
          search = el;
          if (!isTouch()) queueMicrotask(() => search?.focus());
        }}
        label="Search providers"
        value={query()}
        onInput={setQuery}
      />
      <OptionList class="max-h-64">
        <Show when={!found().length}>
          <NoMatches>No provider matches.</NoMatches>
        </Show>
        <For each={found()}>
          {(a) => (
            <button
              type="button"
              class={optionClass}
              onClick={() => props.onPick(a)}
            >
              <span
                class="grid size-4 shrink-0 place-items-center text-meta font-semibold text-muted"
                aria-hidden="true"
              >
                <ProviderLogo id={a.id} fallback={a.name[0]} />
              </span>
              <span class="min-w-0 flex-1 truncate">{a.name}</span>
              <span class="text-meta text-muted">{ways(a)}</span>
            </button>
          )}
        </For>
      </OptionList>
    </div>
  );
}
