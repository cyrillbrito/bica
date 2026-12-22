import { For, Match, Show, Switch, useContext } from 'solid-js';
import Activity from './Activity';
import QuestionCard from './QuestionCard';
import ApprovalCard from '../connectors/ApprovalCard';
import {
  answerForm,
  answerRequest,
  dismissForm,
  requestCardId,
} from '../requests/requests';
import { SessionId } from './step-detail';
import ErrorReply from './ErrorReply';
import Markdown from '../markdown/Markdown';
import { Button } from '@bica/ui/button/Button';
import { CopyButton } from '@bica/ui/copy-button/CopyButton';
import { CodeBlock } from '@bica/ui/code-block/CodeBlock';
import {
  PruneIcon,
  CompactIcon,
  CopyIcon,
  ForkIcon,
  InfoIcon,
  ParentIcon,
  SessionIcon,
  DetachIcon,
  VoiceIcon,
} from '@bica/ui/icons/icons';
import Chevron from '@bica/ui/chevron/Chevron';
import { SpinnerGlyph } from '@bica/ui/spinner/Spinner';
import { copyText } from '@bica/ui/clipboard/clipboard';
import { paths } from '../router';
import { imageUrl, openImage } from './images';
import { clockTime } from '@bica/ui/time/time';
import { formatTokens } from '../ui/format';
import { contextMenu } from '@bica/ui/context-menu/ContextMenu';
import type { ApprovalRequest } from '@bica/shared/requests';
import { type Message, type UserRequest } from '@bica/shared/transcript';
import { promptArrived } from './queue-glide';
import { retrySession } from './sessions';

export default function MessageRow(props: {
  message: Message;
  // Unset: no fork button, as in a bot's session.
  onFork?: (at: number) => void;
  // A card was answered: the reply is worth following.
  onAnswered?: () => void;
  // A fork's original, for the divider.
  forkedFrom?: { id: string; title: string };
  // Where relative paths in replies start.
  cwd?: string;
}) {
  const session = useContext(SessionId);
  const text = () =>
    'text' in props.message ? (props.message.text ?? '') : '';
  // A static wrapper: the list's insert effect then doesn't track every row.
  return (
    <div
      class="group/row flex flex-col rounded-lg"
      data-key={props.message.key}
      data-kind={props.message.kind}
    >
      <Switch>
        <Match
          when={
            props.message.kind === 'user' && props.message.from
              ? { ...props.message, from: props.message.from }
              : undefined
          }
        >
          {(note) => {
            const head = () => note().text.split('\n', 1)[0]!;
            const rest = () => note().text.slice(head().length).trim();
            return (
              // Sent by Bica or another session: the agent reads it as a
              // prompt, but it isn't yours, so it stays out of the way.
              <details class="group/note expand border-l-2 border-line pl-3">
                <summary
                  class={[
                    'flex min-w-0 list-none items-center gap-1.5 text-meta text-muted [&::-webkit-details-marker]:hidden',
                    rest()
                      ? 'cursor-pointer hover:text-fg'
                      : 'pointer-events-none',
                  ]}
                >
                  {note().from.session ? <SessionIcon /> : <InfoIcon />}
                  <Show
                    when={note().from.session}
                    fallback={<span class="shrink-0">{note().from.label}</span>}
                  >
                    {(id) => (
                      <a
                        class="pointer-events-auto max-w-40 shrink-0 truncate hover:text-fg hover:underline"
                        href={paths.s(id())}
                      >
                        {note().from.label}
                      </a>
                    )}
                  </Show>
                  <span class="min-w-0 truncate">· {head()}</span>
                  <time
                    class="shrink-0"
                    datetime={new Date(note().timestamp).toISOString()}
                    title={new Date(note().timestamp).toLocaleString()}
                  >
                    · {clockTime(note().timestamp)}
                  </time>
                  <Show when={rest()}>
                    <Chevron class="group-open/note:rotate-90" />
                  </Show>
                </summary>
                <Show when={rest()}>
                  {(body) => (
                    <div class="mt-2">
                      <Markdown text={body()} cwd={props.cwd} />
                    </div>
                  )}
                </Show>
              </details>
            );
          }}
        </Match>
        <Match when={props.message.kind === 'user' ? props.message : undefined}>
          {(user) => (
            <div class="flex max-w-[85%] flex-col items-end gap-1 self-end">
              <Show when={user().images.length}>
                <div class="flex flex-wrap justify-end gap-1.5">
                  <For each={user().images}>
                    {(image) => (
                      <button
                        type="button"
                        class="relative block cursor-zoom-in overflow-hidden rounded-card border border-line"
                        title="Open full size"
                        onClick={() => openImage(image)}
                      >
                        <img
                          src={imageUrl(image)}
                          alt=""
                          class="max-h-40 max-w-full object-contain"
                        />
                        <Show when={image.ref}>
                          <span class="absolute bottom-1 left-1 rounded-sm bg-bg/80 px-1 text-meta text-fg tabular-nums">
                            #{image.ref}
                          </span>
                        </Show>
                      </button>
                    )}
                  </For>
                </div>
              </Show>
              <Show when={user().text}>
                <div
                  ref={(el) => promptArrived(el, user().text)}
                  {...contextMenu(() => [
                    {
                      label: 'Copy',
                      icon: <CopyIcon />,
                      onSelect: () => void copyText(user().text),
                    },
                  ])}
                  class="context-target max-w-full rounded-sheet border border-line bg-surface px-3 py-[11px] text-read whitespace-pre-wrap wrap-anywhere shadow-raised"
                >
                  {user().text}
                </div>
              </Show>
              {/* Quiet until the prompt is hovered, like a reply's actions. */}
              <div class="-mb-2 flex items-center gap-0.5 text-meta text-muted opacity-0 transition-opacity duration-200 group-hover/row:opacity-100 focus-within:opacity-100 touch:opacity-100">
                <Show when={user().text}>
                  <CopyButton
                    title="Copy prompt"
                    text={() => user().text}
                    class="touch:hidden"
                  />
                </Show>
                <time
                  class="px-1"
                  datetime={new Date(user().timestamp).toISOString()}
                  title={new Date(user().timestamp).toLocaleString()}
                >
                  {clockTime(user().timestamp)}
                </time>
              </div>
            </div>
          )}
        </Match>
        <Match when={props.message.kind === 'text'}>
          <Markdown text={text()} cwd={props.cwd} streaming />
        </Match>
        <Match
          when={props.message.kind === 'activity' ? props.message : undefined}
        >
          {(activity) => <Activity activity={activity()} />}
        </Match>
        <Match
          when={props.message.kind === 'request' ? props.message : undefined}
        >
          {(row) => (
            <Switch>
              <Match
                when={
                  row().request.kind === 'question'
                    ? (row().request as Extract<
                        UserRequest,
                        { kind: 'question' }
                      >)
                    : undefined
                }
              >
                {(ask) => (
                  <QuestionCard
                    id={requestCardId(row().key)}
                    questions={ask().questions}
                    title={ask().title}
                    posted={ask().posted}
                    open={row().open}
                    answer={row().answer}
                    onAnswer={(answers, secrets) => {
                      props.onAnswered?.();
                      return answerForm(
                        session!(),
                        row().key,
                        answers,
                        secrets,
                      );
                    }}
                    onDismiss={() => dismissForm(session!(), row().key)}
                  />
                )}
              </Match>
              <Match
                when={
                  row().request.kind === 'approval'
                    ? (row().request as ApprovalRequest)
                    : undefined
                }
              >
                {(approval) => (
                  <ApprovalCard
                    request={approval()}
                    open={row().open}
                    answer={row().answer}
                    onAnswer={(value) =>
                      answerRequest(session!(), row().key, value)
                    }
                  />
                )}
              </Match>
            </Switch>
          )}
        </Match>
        <Match when={props.message.kind === 'call' ? props.message : undefined}>
          {(c) => (
            // Said in a voice call: a record for you, not the agent's context.
            <div class="flex flex-col gap-1.5 border-l-2 border-line pl-3">
              <div class="flex items-center gap-1.5 text-meta text-muted">
                <VoiceIcon />
                Voice call
                <Show when={c().lines[0]?.at}>
                  {(at) => (
                    <time datetime={new Date(at()).toISOString()}>
                      · {clockTime(at())}
                    </time>
                  )}
                </Show>
              </div>
              <For each={c().lines}>
                {(line) => (
                  <p class="text-ui">
                    <span
                      class={[
                        'mr-1.5 font-medium',
                        line.who === 'you' && 'text-muted',
                      ]}
                    >
                      {line.who === 'you' ? 'You' : 'Voice'}
                    </span>
                    {line.text}
                  </p>
                )}
              </For>
              <Show when={c().live}>
                {(live) => (
                  <p class="text-ui" aria-live="polite">
                    <span class="mr-1.5 font-medium">Voice</span>
                    {live()}
                  </p>
                )}
              </Show>
            </div>
          )}
        </Match>
        <Match when={props.message.kind === 'end' ? props.message : undefined}>
          {(end) => (
            // Tucked under the reply it belongs to: quiet until the reply
            // is hovered or focused (affectUI's Message Actions).
            <div
              class="-mt-4 -ml-1.5 flex text-muted opacity-0 transition-opacity duration-200 ease-out group-data-show/row:opacity-100 focus-within:opacity-100 touch:opacity-100"
              role="toolbar"
              aria-label="Reply actions"
            >
              <Show when={end().text}>
                {(text) => <CopyButton title="Copy reply" text={text} />}
              </Show>
              <Show when={props.onFork}>
                {(fork) => (
                  <Button
                    square
                    variant="ghost"
                    size="xs"
                    title="Fork from here"
                    onClick={() => fork()(end().at)}
                  >
                    <ForkIcon />
                  </Button>
                )}
              </Show>
            </div>
          )}
        </Match>
        <Match when={props.message.kind === 'forked'}>
          <div class={RULE}>
            <div class="h-px flex-1 bg-line" />
            <Show when={props.forkedFrom} fallback="Forked here">
              {(from) => (
                <a
                  class="flex min-w-0 items-center gap-1.5 hover:text-fg"
                  href={paths.s(from().id)}
                >
                  <ForkIcon />
                  <span class="truncate">
                    Forked from {from().title || 'another session'}
                  </span>
                </a>
              )}
            </Show>
            <div class="h-px flex-1 bg-line" />
          </div>
        </Match>
        <Match
          when={props.message.kind === 'in-charge' ? props.message : undefined}
        >
          {(h) => (
            <div class={RULE}>
              <div class="h-px flex-1 bg-line" />
              <Show
                when={h().to === 'you'}
                fallback={
                  <>
                    <ParentIcon />
                    Handed back to the parent session
                  </>
                }
              >
                <DetachIcon />
                Detached from its parent
              </Show>
              <div class="h-px flex-1 bg-line" />
            </div>
          )}
        </Match>
        <Match
          when={props.message.kind === 'compaction' ? props.message : undefined}
        >
          {(c) => (
            <div class="flex items-start gap-1">
              <details class="group/row expand min-w-0 flex-1">
                <summary
                  class={[RULE, 'h-6 cursor-pointer list-none hover:text-fg']}
                  title={`${c().before ? `${formatTokens(c().before!)} tokens of context summarized into` : 'Summarized into'} about ${formatTokens(c().after)}. Click to read the summary.`}
                >
                  <div class="h-px flex-1 bg-line" />
                  <CompactIcon />
                  {c().auto ? 'Auto-compacted' : 'Compacted'}
                  <span class="tabular-nums">
                    · {c().before ? `${formatTokens(c().before!)} → ` : ''}
                    {formatTokens(c().after)}
                  </span>
                  <Chevron class="group-open/row:rotate-90" />
                  <div class="h-px flex-1 bg-line" />
                </summary>
                <CodeBlock class="mt-3" label="Summary">
                  <div class="px-4 py-3">
                    <Markdown text={c().summary} />
                  </div>
                </CodeBlock>
              </details>
              <RuleFork
                onFork={props.onFork}
                at={c().at}
                title="Fork from here, with the summary"
              />
            </div>
          )}
        </Match>
        <Match
          when={props.message.kind === 'prune' ? props.message : undefined}
        >
          {(c) => (
            <div class="flex items-center gap-1">
              <div
                class={[RULE, 'h-6 min-w-0 flex-1']}
                title="Old tool output was cleared from what the model reads. The transcript keeps all of it."
              >
                <div class="h-px flex-1 bg-line" />
                <PruneIcon />
                Pruned old output
                <Show when={c().freed}>
                  {(freed) => (
                    <span class="tabular-nums">· −{formatTokens(freed())}</span>
                  )}
                </Show>
                <div class="h-px flex-1 bg-line" />
              </div>
              <RuleFork
                onFork={props.onFork}
                at={c().at}
                title="Fork from here, pruned"
              />
            </div>
          )}
        </Match>
        <Match
          when={props.message.kind === 'compacting' ? props.message : undefined}
        >
          {(c) => (
            <div
              class={[RULE, c().retry && 'text-warn-ink']}
              title={c().retry}
              role="status"
            >
              <div class="h-px flex-1 bg-line" />
              <SpinnerGlyph />
              <span class={c().retry ? undefined : 'shimmer'}>
                {c().retry
                  ? 'Compacting failed, retrying…'
                  : c().auto
                    ? 'Context is full, compacting…'
                    : 'Compacting context…'}
              </span>
              <div class="h-px flex-1 bg-line" />
            </div>
          )}
        </Match>
        <Match
          when={props.message.kind === 'pruning' ? props.message : undefined}
        >
          {(c) => (
            <div class={RULE} role="status">
              <div class="h-px flex-1 bg-line" />
              <SpinnerGlyph />
              <span class="shimmer">
                {c().running
                  ? 'Pruning old output at the next turn…'
                  : 'Pruning old output…'}
              </span>
              <div class="h-px flex-1 bg-line" />
            </div>
          )}
        </Match>
        <Match
          when={props.message.kind === 'error' ? props.message : undefined}
        >
          {(e) => (
            <ErrorReply
              text={e().text}
              tries={e().tries}
              onRetry={
                e().canRetry && session
                  ? () => retrySession(session())
                  : undefined
              }
            />
          )}
        </Match>
      </Switch>
    </div>
  );
}

// A fork button at the end of a rule, quiet until the row is hovered.
function RuleFork(props: {
  onFork?: (at: number) => void;
  at: number;
  title: string;
}) {
  return (
    <Show when={props.onFork}>
      {(fork) => (
        <Button
          square
          variant="ghost"
          size="xs"
          class="shrink-0 text-muted opacity-0 transition-opacity duration-200 ease-out group-data-show/row:opacity-100 focus-visible:opacity-100 touch:opacity-100"
          title={props.title}
          onClick={() => fork()(props.at)}
        >
          <ForkIcon />
        </Button>
      )}
    </Show>
  );
}

// A full-width line with a label in the middle.
export const RULE =
  'flex items-center gap-2 text-meta text-muted [&::-webkit-details-marker]:hidden';
