import { For, Match, Show, Switch, createSignal, onSettled } from 'solid-js';

import {
  DISMISSED,
  SKIPPED,
  answersOf,
  type Question,
} from '@bica/shared/requests';
import {
  RequestFooter,
  RequestHeader,
  RequestSheet,
  RequestTray,
  ResolvedRow,
} from '../requests/RequestCard';
import { Button } from '@bica/ui/button/Button';
import { CheckMark } from '@bica/ui/check-mark/CheckMark';
import { Input } from '@bica/ui/input/Input';
import { Textarea } from '@bica/ui/textarea/Textarea';
import { Kbd } from '@bica/ui/kbd/Kbd';
import { Badge } from '@bica/ui/badge/Badge';
import { FormIcon, QuestionIcon, SecretIcon } from '@bica/ui/icons/icons';

const MAC = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);

const YES_NO: Question['options'] = [{ label: 'Yes' }, { label: 'No' }];

/** The options a question offers as buttons: a choice's, or Yes and No. */
function optionsOf(q: Question): Question['options'] {
  if (q.type === 'yesno') return YES_NO;
  return !q.type || q.type === 'choice' ? q.options : [];
}

// Open cards in the order they mounted: with nothing focused, the newest
// takes the number keys and ⌘↵, so two open forms never both answer.
const openCards: { open: () => boolean }[] = [];

/**
 * The agent's form (the `ask` tool), a request card after affectUI's
 * Decision Inbox: choices with number keys, text, yes or no, numbers, and
 * secrets, ⌘↵ to send. Any question can be skipped. A secret goes to the
 * server apart from the answers and never into the transcript. A posted
 * form stays open, whatever else happens, until it is sent or dismissed.
 * Once answered, the card glides down into one row, which opens to the
 * questions and the answers.
 */
export default function QuestionCard(props: {
  id?: string;
  questions: Question[];
  title?: string;
  posted?: boolean;
  open: boolean;
  // The prompt that answered, from the card or the composer.
  answer?: { text: string; value?: string };
  onAnswer: (
    answers: string[],
    secrets: Record<string, string>,
  ) => Promise<unknown>;
  onDismiss?: () => Promise<unknown>;
}) {
  // Per question: picked option labels, and what was written.
  const [picks, setPicks] = createSignal<string[][]>([], { name: 'askPicks' });
  const [notes, setNotes] = createSignal<string[]>([], { name: 'askNotes' });
  const [sending, setSending] = createSignal(false, { name: 'askSending' });
  // The question the number keys pick for: the one with focus, or the first open one.
  const [current, setCurrent] = createSignal<number>(-1, {
    name: 'askCurrent',
  });

  const answered = (i: number) =>
    (picks()[i] ?? []).length > 0 || !!notes()[i]?.trim();
  const skipped = () => props.questions.filter((_, i) => !answered(i)).length;
  const ready = () => skipped() < props.questions.length && !sending();

  const send = async () => {
    if (!ready()) return;
    setSending(true);
    try {
      const secrets: Record<string, string> = {};
      const answers = props.questions.map((q, i) => {
        const note = notes()[i] ?? '';
        if (q.type === 'secret') {
          // Kept as typed: a key's spaces may be part of it.
          if (q.name && note) secrets[q.name] = note;
          return '';
        }
        const chosen = (picks()[i] ?? [])
          .map((l) => l.replace(/\s*\(Recommended\)$/, ''))
          .join(', ');
        return [chosen, note.trim()].filter(Boolean).join(' — ');
      });
      await props.onAnswer(answers, secrets);
    } catch {
      setSending(false);
    }
  };

  const [dismissing, setDismissing] = createSignal(false, {
    name: 'askDismissing',
  });
  const dismiss = async () => {
    setDismissing(true);
    try {
      await props.onDismiss?.();
    } catch {
      setDismissing(false);
    }
  };

  // Tapping a picked option again takes it back, so a question can be left blank.
  const pick = (q: number, label: string) => {
    const current = picks()[q] ?? [];
    const next = current.includes(label)
      ? current.filter((l) => l !== label)
      : props.questions[q]!.multiSelect
        ? [...current, label]
        : [label];
    setPicks(
      props.questions.map((_, i) => (i === q ? next : (picks()[i] ?? []))),
    );
  };

  const write = (q: number, text: string) =>
    setNotes(
      props.questions.map((_, i) => (i === q ? text : (notes()[i] ?? ''))),
    );

  const target = () => {
    const c = current();
    if (c >= 0) return c;
    const open = props.questions.findIndex((_, i) => !answered(i));
    return open >= 0 ? open : 0;
  };

  let root!: HTMLDivElement;
  const me = { open: () => props.open };
  // Number keys pick, ⌘↵ sends: inside the card, or with nothing focused
  // (the page itself) on the newest open card, so a glance and a key is enough.
  onSettled(() => {
    openCards.push(me);
    const onKey = (e: KeyboardEvent) => {
      if (!props.open || sending() || e.defaultPrevented || e.isComposing)
        return;
      const inside = root.contains(document.activeElement);
      const newest = openCards.filter((c) => c.open()).at(-1) === me;
      if (!inside && (document.activeElement !== document.body || !newest))
        return;
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        void send();
        return;
      }
      const typing = (document.activeElement as Element | null)?.matches(
        'input, textarea, [contenteditable]',
      );
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      const q = props.questions[target()];
      const options = q ? optionsOf(q) : [];
      if (!Number.isInteger(n) || n < 1 || n > options.length) return;
      e.preventDefault();
      pick(target(), options[n - 1]!.label);
    };
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
      openCards.splice(openCards.indexOf(me), 1);
    };
  });

  const count = () => props.questions.length;
  const title = () => props.title || 'The agent asks';
  return (
    <RequestTray
      id={props.id}
      open={props.open}
      label={props.open ? title() : 'Asked'}
      busy={sending() || dismissing()}
      resolved={(seen) => (
        <Resolved
          questions={props.questions}
          title={props.title}
          answer={props.answer}
          seen={seen}
        />
      )}
    >
      <div ref={(el) => (root = el)} class="contents">
        <RequestHeader
          icon={props.posted ? <FormIcon /> : <QuestionIcon />}
          title={title()}
        >
          <span class="shrink-0">
            · {count()} {count() === 1 ? 'question' : 'questions'}
          </span>
        </RequestHeader>
        <RequestSheet class="gap-5">
          <For each={props.questions} keyed={false}>
            {(q, i) => (
              <fieldset
                class="flex min-w-0 flex-col gap-2"
                disabled={sending() || dismissing()}
                onFocusIn={() => setCurrent(i)}
              >
                <legend class="contents">
                  <span class="flex items-baseline gap-2">
                    <Show when={q().header}>
                      <Badge variant="caption" class="shrink-0">
                        {q().header}
                      </Badge>
                    </Show>
                    <Show when={q().multiSelect && optionsOf(q()).length}>
                      <span class="text-meta text-muted">Pick any</span>
                    </Show>
                  </span>
                  <span class="mt-1.5 block text-pretty font-medium">
                    {q().question}
                  </span>
                </legend>
                <div class="flex flex-col gap-1">
                  <For each={optionsOf(q())} keyed={false}>
                    {(option, n) => {
                      const picked = () =>
                        (picks()[i] ?? []).includes(option().label);
                      return (
                        <button
                          type="button"
                          aria-pressed={picked() ? 'true' : 'false'}
                          aria-keyshortcuts={n < 9 ? String(n + 1) : undefined}
                          class={[
                            // BoardUI's radio and checkbox cards: a white card
                            // on a hairline, its box filling blue when picked.
                            'group/opt flex min-h-11 items-center gap-2.5 rounded-card border bg-surface px-3 py-2 text-left transition-[background-color,border-color,scale] duration-150 ease-out disabled:opacity-60 motion-safe:active:scale-99',
                            picked()
                              ? 'border-accent/60'
                              : 'border-line not-disabled:hover:border-line-strong not-disabled:hover:bg-surface-hover',
                          ]}
                          onClick={() => pick(i, option().label)}
                        >
                          <CheckMark radio={!q().multiSelect} on={picked()} />
                          <span class="flex min-w-0 flex-1 flex-col">
                            <span class="wrap-anywhere">{option().label}</span>
                            <Show when={option().description}>
                              <span class="text-meta text-pretty text-muted">
                                {option().description}
                              </span>
                            </Show>
                          </span>
                          <Show when={n < 9}>
                            <Kbd
                              subtle
                              class={
                                target() === i
                                  ? 'transition-opacity'
                                  : 'opacity-0 transition-opacity'
                              }
                            >
                              {n + 1}
                            </Kbd>
                          </Show>
                        </button>
                      );
                    }}
                  </For>
                  <Field
                    question={q()}
                    value={notes()[i] ?? ''}
                    onInput={(value) => write(i, value)}
                  />
                </div>
              </fieldset>
            )}
          </For>
        </RequestSheet>
        <RequestFooter>
          <span class="mr-auto text-meta text-muted">
            {skipped() && count() > 1 && ready()
              ? `${skipped()} left blank, sent as skipped`
              : props.posted
                ? 'Stays open until you send it. Skip any you don’t want to answer.'
                : 'Skip any you don’t want to answer.'}
          </span>
          <Show when={props.posted && props.onDismiss}>
            <Button
              size="small"
              variant="ghost"
              disabled={sending() || dismissing()}
              loading={dismissing()}
              onClick={dismiss}
            >
              Dismiss
            </Button>
          </Show>
          <Button
            size="small"
            variant="soft"
            disabled={!ready() && !sending()}
            loading={sending()}
            aria-keyshortcuts={MAC ? 'Meta+Enter' : 'Control+Enter'}
            class="pr-1.5"
            onClick={send}
          >
            {skipped() && count() > 1 ? `Send, skip ${skipped()}` : 'Send'}
            <Kbd subtle>{MAC ? '⌘↵' : 'Ctrl↵'}</Kbd>
          </Button>
        </RequestFooter>
      </div>
    </RequestTray>
  );
}

/** Where a question is written: a choice's own answer, text, a number, or a secret. */
function Field(props: {
  question: Question;
  value: string;
  onInput: (value: string) => void;
}) {
  const label = () => `Your answer to: ${props.question.question}`;
  return (
    <Switch>
      <Match when={props.question.type === 'secret'}>
        <Input
          type="password"
          class="touch:h-11"
          leadingIcon={SecretIcon}
          autocomplete="off"
          spellcheck={false}
          data-1p-ignore
          data-lpignore="true"
          placeholder={props.question.placeholder ?? 'Paste it here'}
          aria-label={label()}
          value={props.value}
          onValueChange={props.onInput}
        />
        <span class="text-meta text-muted">
          Saved in Bica as <code class="font-mono">${props.question.name}</code>
          . The agent never sees it.
        </span>
      </Match>
      <Match when={props.question.type === 'text' && props.question.multiline}>
        <Textarea
          autoResize
          placeholder={props.question.placeholder ?? 'Your answer…'}
          aria-label={label()}
          value={props.value}
          onValueChange={props.onInput}
        />
      </Match>
      <Match when={props.question.type === 'yesno'}>{null}</Match>
      <Match when={true}>
        <Input
          class="touch:h-11"
          inputmode={props.question.type === 'number' ? 'decimal' : undefined}
          placeholder={
            props.question.placeholder ??
            (props.question.type === 'text'
              ? 'Your answer…'
              : props.question.type === 'number'
                ? 'A number'
                : 'Your own answer, or a note…')
          }
          aria-label={label()}
          value={props.value}
          onValueChange={props.onInput}
        />
      </Match>
    </Switch>
  );
}

/** The answered card, folded to one row that opens to the questions and answers. */
function Resolved(props: {
  questions: Question[];
  title?: string;
  answer?: { text: string; value?: string };
  seen: boolean;
}) {
  const dismissed = () => props.answer?.value === DISMISSED;
  const answers = () =>
    dismissed() ? undefined : answersOf(props.questions, props.answer?.text);
  const first = () => props.title || props.questions[0]?.question || '';
  const more = () => (props.title ? 0 : props.questions.length - 1);
  return (
    <ResolvedRow
      seen={props.seen}
      outcome={
        props.answer === undefined
          ? 'closed'
          : dismissed()
            ? 'declined'
            : 'done'
      }
      summary={
        <>
          <span class="text-muted">
            {dismissed() ? 'Dismissed ' : 'Asked '}
          </span>
          {first()}
          <Show when={more() > 0}>
            <span class="text-muted"> · +{more()} more</span>
          </Show>
        </>
      }
    >
      <For each={props.questions} keyed={false}>
        {(q, i) => (
          <div class="flex flex-col gap-1">
            <div class="text-meta font-medium text-muted">{q().header}</div>
            <div class="text-pretty text-muted">{q().question}</div>
            <Show
              when={answers()}
              fallback={
                <div class="text-meta text-muted">
                  {optionsOf(q())
                    .map((o) => o.label)
                    .join(' · ')}
                </div>
              }
            >
              {(list) => (
                <Show
                  when={list()[i] !== SKIPPED && list()[i]}
                  fallback={<div class="text-muted italic">Skipped</div>}
                >
                  {(answer) => (
                    <div class="whitespace-pre-wrap wrap-anywhere">
                      {answer()}
                    </div>
                  )}
                </Show>
              )}
            </Show>
          </div>
        )}
      </For>
      <Show when={!answers() && !dismissed() && props.answer?.text}>
        {(text) => (
          <div class="flex flex-col gap-1 border-t border-line pt-3">
            <div class="text-meta font-medium text-muted">Your answer</div>
            <div class="whitespace-pre-wrap wrap-anywhere">{text()}</div>
          </div>
        )}
      </Show>
    </ResolvedRow>
  );
}
