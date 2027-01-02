import { For, Show, createMemo, createSignal } from 'solid-js';
import type { JSX } from '@solidjs/web';

import {
  answer,
  cancelSignIn,
  signIn,
  signOut,
  useAccounts,
  useFirst,
} from './models';
import { onDevMachine, useSignInFlow } from './sign-in-flow';
import type { Account, SignIn } from '@bica/shared/protocol';
import Alert from '../ui/Alert';
import { Button, buttonClass } from '@bica/ui/button/Button';
import {
  SettingsCard,
  addRowClass,
  addTileClass,
} from '@bica/ui/settings-card/SettingsCard';
import { TextField } from '@bica/ui/text-field/TextField';
import { checkKey } from './keys';
import { ExternalIcon, PlusIcon } from '@bica/ui/icons/icons';
import { SpinnerGlyph } from '@bica/ui/spinner/Spinner';
import {
  NoMatches,
  OptionGroup,
  OptionList,
  optionClass,
} from '@bica/ui/option/Option';
import {
  MenuPopover,
  MenuPopoverSearch,
} from '@bica/ui/menu-popover/MenuPopover';
import { Badge } from '@bica/ui/badge/Badge';
import { providerLogo } from './provider-logos';
import { matches } from '@bica/ui/text/search';
import { isTouch } from '../ui/layout';

type Method = Account['methods'][number]['type'];
type Choice = { account: Account; type: Method };

export function useAttempt() {
  const [failed, setFailed] = createSignal<string | null>(null, {
    name: 'accountError',
  });
  const attempt = (action: Promise<unknown>) => {
    setFailed(null);
    action.catch((error: Error) => setFailed(error.message));
  };
  return { failed, attempt };
}

/**
 * Settings → Providers: what Bica can reach, one row each, and Add provider
 * for the rest. Only what's saved here counts, not keys in the environment.
 * Tool keys such as Exa's have their own card, WebAccess.
 */
export default function Accounts() {
  const data = useAccounts();
  const { failed, attempt } = useAttempt();
  const signingIn = () => data().signIn?.account;
  // Connected ones, and the one a sign-in is running for.
  const listed = createMemo(
    () =>
      data().accounts.filter(
        (a) => !a.tool && (a.status || a.id === signingIn()),
      ),
    { name: 'listedAccounts' },
  );
  const empty = () => !listed().length;
  const connected = () => listed().filter((a) => a.status);

  const flow = useSignInFlow(data, attempt);
  // A plan already signed in takes another account.
  const choose = (c: Choice) =>
    flow.start(c.account.id, c.type, !!c.account.status);

  const Row = (a: Account) => (
    <AccountRow
      account={a}
      first={a === connected()[0]}
      signIn={data().signIn}
      attempt={attempt}
      onStart={(type) => flow.start(a.id, type)}
      onAnswer={() => flow.answered()}
    />
  );

  return (
    <SettingsCard footer="Models come from the first provider here that has them, unless a session picks another under Via. A plan's accounts take turns in this order, each until it passes 98% of a limit. Saved on the server, readable only by you.">
      <Show
        when={!empty()}
        fallback={
          <p class="px-3.5 py-3 text-meta text-muted">
            Nothing connected yet. Add a provider to start a session.
          </p>
        }
      >
        <ul class="flex flex-col divide-y divide-line">
          <For each={listed()}>{Row}</For>
        </ul>
      </Show>
      <Show when={failed()}>
        {(message) => (
          <div class="p-2">
            <Alert>{message()}</Alert>
          </div>
        )}
      </Show>
      <AddProvider accounts={data().accounts} onChoose={choose} />
    </SettingsCard>
  );
}

/**
 * Settings → Tools → Web access: Exa, which the agents' web search and fetch go
 * through. Always shown, since without its key both tools are off.
 */
export function WebAccess() {
  const data = useAccounts();
  const { failed, attempt } = useAttempt();
  const tools = () => data().accounts.filter((a) => a.tool);
  return (
    <SettingsCard
      title="Web access"
      description="Web search and page reading go through Exa. They work without a key, up to a low limit. A key on Exa's free plan raises it."
      footer={
        <>
          Usage and credits are on{' '}
          <a
            class="underline underline-offset-2 hover:text-fg"
            href="https://dashboard.exa.ai/billing"
            target="_blank"
            rel="noreferrer"
          >
            Exa's dashboard
          </a>
          .
        </>
      }
    >
      <ul class="flex flex-col divide-y divide-line">
        <For each={tools()}>
          {(a) => (
            <AccountRow
              account={a}
              signIn={data().signIn}
              attempt={attempt}
              onStart={(type) => attempt(signIn(a.id, type))}
            />
          )}
        </For>
      </ul>
      <Show when={failed()}>
        {(message) => (
          <div class="p-2">
            <Alert>{message()}</Alert>
          </div>
        )}
      </Show>
    </SettingsCard>
  );
}

function AccountRow(props: {
  account: Account;
  // First of the Providers list, where Use first would change nothing;
  // unset where there is no order, as for tools.
  first?: boolean;
  signIn: SignIn | null | undefined;
  attempt: (action: Promise<unknown>) => void;
  onStart: (type: Method) => void;
  onAnswer?: () => void;
}) {
  const a = () => props.account;
  const signingIn = () => props.signIn?.account === a().id;
  return (
    <li class="flex flex-col gap-2.5 px-3.5 py-3">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Tile id={a().id} name={a().name} on={!!a().status} />
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="flex min-w-0 items-center gap-2">
            <span class="truncate font-medium">{a().name}</span>
            <Show when={a().expired}>
              <Badge variant="caption" color="rose">
                Expired
              </Badge>
            </Show>
          </span>
          <Status account={a()} signingIn={signingIn()} />
        </span>
        <Show when={!signingIn()}>
          {/* On a phone a provider's actions get their own line under its name,
              so the name keeps its room. A tool has one, which fits beside it. */}
          <span
            class={[
              'flex shrink-0 justify-end gap-1.5',
              props.first !== undefined &&
                'max-sm:w-full max-sm:justify-start max-sm:pl-11',
            ]}
          >
            <Show
              when={a().status}
              fallback={
                <Button
                  size="xs"
                  variant="secondary"
                  onClick={() => props.onStart(a().methods[0]!.type)}
                >
                  {a().methods[0]?.label}
                </Button>
              }
            >
              {/* Signing in again replaces the saved sign-in in place. */}
              <Show when={a().status?.type === 'oauth'}>
                <Button
                  size="xs"
                  variant={a().expired ? 'primary' : 'secondary'}
                  onClick={() => props.onStart('oauth')}
                >
                  Sign in again
                </Button>
              </Show>
              <Show when={props.first === false}>
                <Button
                  size="xs"
                  variant="secondary"
                  onClick={() => props.attempt(useFirst(a().id))}
                >
                  Use first
                </Button>
              </Show>
              <Button
                size="xs"
                variant="secondary"
                onClick={() => props.attempt(signOut(a().id))}
              >
                {a().status?.type === 'oauth' ? 'Sign out' : 'Remove'}
              </Button>
            </Show>
          </span>
        </Show>
      </div>
      <Show when={signingIn() && props.signIn}>
        {(current) => (
          <SignInPanel
            signIn={current()}
            account={a()}
            onAnswer={(id, value) => {
              props.onAnswer?.();
              props.attempt(answer(id, value));
            }}
            onCancel={() => props.attempt(cancelSignIn())}
          />
        )}
      </Show>
    </li>
  );
}

function Tile(props: { id: string; name: string; on: boolean }) {
  return (
    <span
      class={[
        'grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface shadow-raised font-semibold',
        !props.on && 'text-muted',
      ]}
      aria-hidden="true"
    >
      <ProviderLogo id={props.id} fallback={props.name.slice(0, 1)} />
    </span>
  );
}

/** The provider's logo in the text color, or `fallback` where there's none. */
export function ProviderLogo(props: {
  id: string;
  fallback: JSX.Element;
  class?: string;
}) {
  return (
    <Show when={providerLogo(props.id)} fallback={props.fallback}>
      {(url) => (
        <span
          class={['size-4 bg-current', props.class]}
          style={{
            'mask-image': `url(${url()})`,
            'mask-size': 'contain',
            'mask-repeat': 'no-repeat',
            'mask-position': 'center',
          }}
        />
      )}
    </Show>
  );
}

/**
 * Which account or key this is. Every one listed is connected, so it never
 * says so; the plan goes before the email, so a long email cuts only itself.
 */
export function accountLine(account: Account) {
  const { status } = account;
  if (!status) return 'Not set up';
  if (status.type === 'api_key')
    return status.hint ? `Key ending in ${status.hint}` : 'API key';
  return (
    [account.plan, account.email].filter(Boolean).join(' · ') || 'Signed in'
  );
}

function Status(props: { account: Account; signingIn: boolean }) {
  const line = () =>
    props.signingIn && !props.account.status
      ? 'Signing in…'
      : accountLine(props.account);
  return (
    <span class="truncate text-meta text-muted" title={line()}>
      {line()}
    </span>
  );
}

/**
 * The last row of Providers: a menu of every way to connect what isn't
 * yet, one pick each, so a plan sign-in starts straight from it.
 */
function AddProvider(props: {
  accounts: Account[];
  onChoose: (choice: Choice) => void;
}) {
  const id = 'add-provider';
  let search: HTMLInputElement | undefined;
  const [query, setQuery] = createSignal('', { name: 'providerQuery' });
  const found = (...texts: string[]) => matches(query(), ...texts);
  const open = () =>
    props.accounts.filter((a) => !a.status && !a.tool && !a.extra);
  // A plan signed in already is listed again, for another account of it.
  const groups = createMemo(
    () => {
      const plans = props.accounts
        .filter((a) => (!a.status && !a.extra) || a.addAccount)
        .flatMap((a) =>
          a.methods
            .filter((m) => m.type === 'oauth' && found(a.name, a.id, 'plan'))
            .map((m) => ({
              account: a,
              type: m.type,
              title: a.name,
              note: a.status ? 'Another account' : '',
            })),
        );
      const keys = open().flatMap((a) =>
        a.methods
          .filter((m) => m.type === 'api_key' && found(a.name, a.id, 'key'))
          .map((m) => ({
            account: a,
            type: m.type,
            title: a.name,
            note: '',
          })),
      );
      return [
        { label: 'Sign in with a plan', items: plans },
        { label: 'Add an API key', items: keys },
      ].filter((g) => g.items.length);
    },
    { name: 'addProviderGroups' },
  );

  return (
    <>
      <button
        type="button"
        popovertarget={id}
        style={{ 'anchor-name': `--${id}` }}
        class={addRowClass}
      >
        <span class={addTileClass} aria-hidden="true">
          <PlusIcon />
        </span>
        Add provider
      </button>
      <MenuPopover
        id={id}
        label="Add provider"
        onToggle={(on) => {
          if (on && !isTouch()) search?.focus();
          if (!on) setQuery('');
        }}
      >
        <MenuPopoverSearch
          ref={(el) => (search = el)}
          label="Search providers"
          value={query()}
          onInput={setQuery}
        />
        <OptionList class="max-h-[60dvh] md:max-h-96">
          <Show when={!groups().length}>
            <NoMatches>No provider matches.</NoMatches>
          </Show>
          <For each={groups()}>
            {(g) => (
              <>
                <OptionGroup>{g.label}</OptionGroup>
                <For each={g.items}>
                  {(item) => (
                    <button
                      type="button"
                      class={optionClass}
                      onClick={() => {
                        document.getElementById(id)?.hidePopover();
                        props.onChoose({
                          account: item.account,
                          type: item.type,
                        });
                      }}
                    >
                      <span
                        class="grid size-4 shrink-0 place-items-center text-meta font-semibold text-muted"
                        aria-hidden="true"
                      >
                        <ProviderLogo
                          id={item.account.id}
                          fallback={item.title.slice(0, 1)}
                        />
                      </span>
                      <span class="min-w-0 flex-1 truncate">{item.title}</span>
                      <Show when={item.note}>
                        <span class="truncate text-meta text-muted">
                          {item.note}
                        </span>
                      </Show>
                    </button>
                  )}
                </For>
              </>
            )}
          </For>
        </OptionList>
      </MenuPopover>
    </>
  );
}

/** A running sign-in's steps: the page to open, a code, or a question. */
export function SignInPanel(props: {
  signIn: SignIn;
  account: Account;
  onAnswer: (prompt: string, value: string) => void;
  onCancel: () => void;
  // Its indent; by default it lines up with a row's name.
  class?: string;
}) {
  const [value, setValue] = createSignal('', { name: 'signInAnswer' });
  const [tried, setTried] = createSignal(false, { name: 'signInTried' });
  const asksCode = () => props.signIn.prompt?.type === 'manual_code';
  // Away from the dev machine, a code step says what to bring back. Some
  // providers, such as ChatGPT, show no code: they send the browser to
  // localhost, which fails here, and the code is in that address.
  const away = () =>
    !asksCode() || onDevMachine()
      ? undefined
      : props.signIn.prompt?.placeholder?.startsWith('http')
        ? "After you sign in, the page won't load on this device. That's expected: copy its whole address and paste it here."
        : 'No code is needed if you sign in at localhost, on the computer that runs Bica.';
  // Once the code is in, there's nothing left to do on the page.
  const url = () =>
    !props.signIn.prompt && props.signIn.progress ? null : props.signIn.url;
  const check = () =>
    props.signIn.prompt?.type === 'secret'
      ? checkKey(props.signIn.account, props.account.name)
      : undefined;

  return (
    <div
      class={[
        'flex flex-col gap-3 rounded-card border border-line bg-well p-3 appear',
        props.class ?? 'ml-11 max-sm:ml-0',
      ]}
    >
      <Show when={props.account.extra}>
        <p class="text-meta">
          Sign in with the other account. If the page opens on one already here,
          switch accounts there first.
        </p>
      </Show>
      <For each={props.signIn.notes}>
        {(note) => (
          <p class="text-meta">
            {note.message}
            <For each={note.links}>
              {(link) => (
                <>
                  {' '}
                  <a
                    class="underline underline-offset-2"
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {link.label ?? link.url}
                  </a>
                </>
              )}
            </For>
          </p>
        )}
      </For>
      <Show when={url()}>
        {(url) => (
          <div class="flex flex-col items-start gap-1.5">
            <a
              class={buttonClass({
                plain: true,
                variant: asksCode() ? 'secondary' : 'primary',
                size: 'small',
              })}
              href={url()}
              target="_blank"
              rel="noreferrer"
            >
              Open the sign-in page
              <ExternalIcon />
            </a>
            <Show when={!props.signIn.prompt && props.signIn.instructions}>
              <p class="text-meta text-muted">{props.signIn.instructions}</p>
            </Show>
          </div>
        )}
      </Show>
      <Show when={props.signIn.device}>
        {(device) => (
          <p class="flex flex-col gap-1">
            <span class="text-meta text-muted">
              Enter this code at{' '}
              <a
                class="underline underline-offset-2"
                href={device().uri}
                target="_blank"
                rel="noreferrer"
              >
                {device().uri}
              </a>
            </span>
            <span class="font-mono text-display select-all">
              {device().code}
            </span>
          </p>
        )}
      </Show>
      <Show when={props.signIn.prompt}>
        {(prompt) => (
          <Show
            when={prompt().type !== 'select'}
            fallback={
              <div class="flex flex-col gap-1.5">
                <span class="text-meta text-muted">{prompt().message}</span>
                <div class="flex flex-wrap gap-1.5">
                  <For each={prompt().options}>
                    {(option) => (
                      <Button
                        variant="secondary"
                        size="compact"
                        title={option.description}
                        onClick={() => props.onAnswer(prompt().id, option.id)}
                      >
                        {option.label}
                      </Button>
                    )}
                  </For>
                </div>
              </div>
            }
          >
            <form
              class="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setTried(true);
                if (!value().trim() || check()?.(value()).error) return;
                props.onAnswer(prompt().id, value().trim());
                setValue('');
                setTried(false);
              }}
            >
              <TextField
                label={prompt().message.replace(/:$/, '')}
                type={prompt().type === 'secret' ? 'password' : 'text'}
                // A code's is its format, such as "code#state", which reads
                // like something already filled in.
                placeholder={
                  asksCode() ? undefined : (prompt().placeholder ?? undefined)
                }
                value={value()}
                onInput={setValue}
                check={check()}
                touched={tried()}
                autofocus
                hint={
                  prompt().type === 'secret' && props.account.link ? (
                    <a
                      class="underline underline-offset-2 hover:text-fg"
                      href={props.account.link.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Get one: {props.account.link.label}
                    </a>
                  ) : (
                    away()
                  )
                }
              />
              <div class="flex justify-end">
                <Button
                  size="small"
                  type="submit"
                  variant={asksCode() ? 'primary' : 'soft'}
                  disabled={!value().trim()}
                >
                  {prompt().type === 'secret' ? 'Save' : 'Continue'}
                </Button>
              </div>
            </form>
          </Show>
        )}
      </Show>
      <Show when={props.signIn.progress && !props.signIn.error}>
        <p class="flex items-center gap-1.5 text-meta text-muted">
          <SpinnerGlyph />
          {props.signIn.progress}
        </p>
      </Show>
      <Show when={props.signIn.error}>
        {(error) => <Alert>{error()}</Alert>}
      </Show>
      <div class="-ml-1.5">
        <Button size="xs" variant="secondary" onClick={props.onCancel}>
          {props.signIn.error ? 'Close' : 'Cancel'}
        </Button>
      </div>
    </div>
  );
}
