import { For, Show } from 'solid-js';

import { ProviderLogo, SignInPanel, useAttempt } from '../models/Accounts';
import { answer, cancelSignIn, signIn, useAccounts } from '../models/models';
import Alert from '../ui/Alert';
import { Button, buttonClass } from '@bica/ui/button/Button';
import { ExternalIcon, SearchIcon } from '@bica/ui/icons/icons';
import { Done, StepBody } from './parts';

// What a search brings back, to show what the key is for.
const EXAMPLE = {
  query: 'tailwind v4 dark mode',
  found: [
    ['Dark mode', 'tailwindcss.com'],
    ['Upgrade guide', 'tailwindcss.com'],
    ['Discussions: dark variant', 'github.com'],
  ],
};

export default function WebStep() {
  const data = useAccounts();
  const { failed, attempt } = useAttempt();
  const exa = () => data().accounts.find((a) => a.tool);
  const running = () =>
    data().signIn?.account === exa()?.id ? data().signIn : undefined;

  return (
    <StepBody
      title="Let agents search the web"
      about="Agents look up docs and current versions through Exa, a search engine made for AI. It works without a key up to a low limit, and a free Exa key raises it."
    >
      <Show when={exa()}>
        {(a) => (
          <Show
            when={!a().status}
            fallback={<Done>Your Exa key is saved</Done>}
          >
            <div class="overflow-hidden rounded-card border border-line bg-surface shadow-raised">
              <div
                class="flex flex-col gap-2.5 border-b border-line bg-well p-4"
                aria-hidden="true"
              >
                <span class="flex items-center gap-2">
                  <SearchIcon class="size-4 shrink-0 text-muted" />
                  {EXAMPLE.query}
                </span>
                <ul class="flex flex-col gap-1.5 pl-6">
                  <For each={EXAMPLE.found}>
                    {([title, site]) => (
                      <li class="flex items-baseline gap-2 text-muted">
                        <span class="truncate">{title}</span>
                        <span class="shrink-0 text-meta">{site}</span>
                      </li>
                    )}
                  </For>
                </ul>
              </div>
              <div class="flex flex-col gap-4 p-4">
                <div class="flex items-center gap-3">
                  <span class="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-surface shadow-raised">
                    <ProviderLogo id={a().id} fallback="E" class="size-5!" />
                  </span>
                  <span class="flex min-w-0 flex-col">
                    <span class="font-medium">Exa</span>
                    <span class="text-meta text-muted">
                      The free plan is enough
                    </span>
                  </span>
                </div>
                <Show
                  when={running()}
                  fallback={
                    <div class="flex flex-wrap gap-2">
                      {/* A link, so no browser blocks the page; the field
                          waits here for the key it gives. */}
                      <a
                        class={buttonClass({
                          plain: true,
                          variant: 'primary',
                          size: 'small',
                        })}
                        href={a().link?.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => attempt(signIn(a().id, 'api_key'))}
                      >
                        Get a free Exa key
                        <ExternalIcon />
                      </a>
                      <Button
                        variant="secondary"
                        size="small"
                        onClick={() => attempt(signIn(a().id, 'api_key'))}
                      >
                        I have a key
                      </Button>
                    </div>
                  }
                >
                  {(run) => (
                    <SignInPanel
                      // The card around it is its frame.
                      class="rounded-none! border-0! bg-transparent! p-0!"
                      signIn={run()}
                      account={a()}
                      onAnswer={(id, value) => attempt(answer(id, value))}
                      onCancel={() => attempt(cancelSignIn())}
                    />
                  )}
                </Show>
              </div>
            </div>
          </Show>
        )}
      </Show>
      <Show when={failed()}>{(message) => <Alert>{message()}</Alert>}</Show>
    </StepBody>
  );
}
