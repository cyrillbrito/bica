import type { JSX } from '@solidjs/web';
import { Show, createSignal, onCleanup } from 'solid-js';

import { arrive } from '@bica/ui/motion/arrive';
import Alert from '../ui/Alert';
import { Button } from '@bica/ui/button/Button';
import Chevron from '@bica/ui/chevron/Chevron';
import {
  openContextMenu,
  type MenuEntry,
} from '@bica/ui/context-menu/ContextMenu';
import { DiscardIcon, DrawnCheckIcon, SparkleIcon } from '@bica/ui/icons/icons';
import { errorText } from '../ui/errors';

// The summary line git tools truncate at.
const SUBJECT_MAX = 72;

export interface CommitAction {
  id: string;
  label: string;
  icon: JSX.Element;
  disabled?: boolean | string;
  // It may run with an empty box (amend keeps the last message).
  keepsMessage?: boolean;
}

/**
 * The message box with Commit in its footer, like the composer's send, in
 * the Changes tab. "Write" asks the fast
 * model for a message; an empty box commits with one written unseen. A draft
 * fades in with a line under it to write another or undo it (affectUI's
 * Email Draft); a commit that went through draws a check on the button for a
 * moment.
 */
export default function CommitBox(props: {
  // The button's label, "Commit" or "Commit all"; empty: nothing to commit.
  label: string;
  // What it would commit, e.g. "Commit all 3 files", on hover.
  hint?: string;
  // Set by the owner while it commits, pushes, lands…
  busy: string | false;
  // The model's message; null: no fast model is set. Throws on failure.
  suggest: (fresh: boolean) => Promise<string | null>;
  // `action` absent: the plain commit. True when done, so the box clears.
  onCommit: (text: string, action?: string) => Promise<boolean>;
  actions: () => CommitAction[];
  // Its own errors (drafting, no message); the owner shows its own.
  error?: string;
  class?: string;
}) {
  let box: HTMLTextAreaElement | undefined;
  const [message, setMessage] = createSignal('');
  // The message is the model's draft and untouched.
  const [drafted, setDrafted] = createSignal(false);
  const [drafting, setDrafting] = createSignal(false);
  // A commit waits for its unseen message.
  const [writing, setWriting] = createSignal(false);
  // No fast model on the server: no drafts, no button.
  const [noModel, setNoModel] = createSignal(false);
  const [ownError, setOwnError] = createSignal('');
  // What the box held before the draft replaced it, for Undo.
  const [before, setBefore] = createSignal<string | null>(null);
  // Just committed: the button shows a drawn check for a moment.
  const [done, setDone] = createSignal(false);
  let doneTimer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(doneTimer));
  const autoMessage = () => !message().trim() && !noModel();
  const ready = () => !!props.label;
  const busy = () => props.busy || (writing() && 'write');
  const subject = () => message().split('\n')[0]!.trim();

  // Only on request: each draft is a model call, and an agent at work
  // changes files every second.
  let draftRun = 0;
  /** The model's message for what would be committed; null on failure. */
  const write = async (fresh: boolean) => {
    const id = ++draftRun;
    setDrafting(true);
    try {
      const text = await props.suggest(fresh);
      // A newer draft started, or a commit went ahead without this one.
      if (id !== draftRun) return null;
      if (text === null) {
        setNoModel(true);
        setOwnError('No fast model set: write the message yourself');
        return null;
      }
      setOwnError('');
      return text;
    } catch (e) {
      if (id === draftRun) setOwnError(errorText(e));
      return null;
    } finally {
      if (id === draftRun) setDrafting(false);
    }
  };

  const draft = async () => {
    const text = await write(drafted());
    if (text === null) return;
    if (!drafted()) setBefore(message());
    setMessage(text);
    setDrafted(true);
    if (box) arrive(box);
  };

  const undoDraft = () => {
    setMessage(before() ?? '');
    setBefore(null);
    setDrafted(false);
    box?.focus();
  };

  const commit = async (action?: CommitAction) => {
    // Loading buttons swallow clicks, but ⌘↵ submits the form itself.
    if (busy() || (!ready() && !action?.keepsMessage)) return;
    let text = message().trim();
    if (!text && !action?.keepsMessage) {
      if (noModel()) return setOwnError('Write a commit message first');
      setWriting(true);
      const written = await write(false);
      setWriting(false);
      if (written === null) return;
      text = written;
    }
    // Stop a draft in flight from landing in the cleared box.
    draftRun++;
    setDrafting(false);
    setOwnError('');
    if (await props.onCommit(text, action?.id)) {
      setMessage('');
      setDrafted(false);
      setBefore(null);
      setDone(true);
      clearTimeout(doneTimer);
      doneTimer = setTimeout(() => setDone(false), 1800);
    }
  };

  const label = () => {
    if (done() && !busy()) return 'Committed';
    if (busy() === 'write') return 'Writing message…';
    if (busy() === 'commit') return 'Committing…';
    if (busy() === 'push') return 'Pushing…';
    if (busy() === 'land') return 'Landing…';
    return props.label || 'Commit';
  };

  const menu = (): MenuEntry[] =>
    props.actions().map((a) => ({
      label: a.label,
      icon: a.icon,
      disabled: a.disabled,
      onSelect: () => void commit(a),
    }));

  return (
    <form
      class={['flex flex-col gap-2', props.class]}
      onSubmit={(e) => {
        e.preventDefault();
        void commit();
      }}
    >
      <div
        class={[
          // The one white card in the Changes tab, like the composer's box.
          'flex flex-col rounded-sheet border bg-surface shadow-raised transition-colors focus-within:border-line-strong',
          drafting() ? 'border-line-strong' : 'border-line',
        ]}
      >
        <textarea
          ref={(el) => (box = el)}
          name="message"
          rows="2"
          aria-label="Commit message"
          class="max-h-60 min-h-13 resize-none bg-transparent px-3 pt-2.5 pb-1 leading-snug text-fg outline-none [field-sizing:content] placeholder:text-muted touch:text-read"
          placeholder={
            drafting() && !message()
              ? 'Writing a message…'
              : noModel()
                ? 'Commit message'
                : 'Commit message, or leave empty to have one written'
          }
          value={message()}
          onInput={(e) => {
            setMessage(e.currentTarget.value);
            // Edited by hand: it's yours now, nothing to undo.
            setDrafted(false);
            setBefore(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <div class="flex h-10 items-center gap-1 px-1.5 touch:h-13">
          <Show when={!noModel()}>
            <Button
              variant="ghost"
              size="compact"
              class={drafted() && 'text-accent!'}
              title={
                drafted()
                  ? 'Write another message'
                  : 'Write a message from the changes'
              }
              loading={drafting()}
              disabled={!drafting() && (!!busy() || !ready())}
              onClick={() => void draft()}
            >
              <SparkleIcon />
              {drafting() ? 'Writing…' : drafted() ? 'Rewrite' : 'Write'}
            </Button>
            <Show when={drafted() && before() !== null && !drafting()}>
              <Button
                variant="ghost"
                size="compact"
                class="appear"
                title="Put back what was in the box"
                onClick={undoDraft}
              >
                <DiscardIcon />
                Undo
              </Button>
            </Show>
          </Show>
          <span class="min-w-0 flex-1" />
          <Show when={subject().length > 50}>
            <span
              class={[
                'shrink-0 pr-1 text-meta tabular-nums',
                subject().length > SUBJECT_MAX ? 'text-warn' : 'text-muted',
              ]}
              title={`Summary line: keep it to ${SUBJECT_MAX} characters`}
            >
              {subject().length}/{SUBJECT_MAX}
            </span>
          </Show>
          <div class="flex shrink-0">
            <Button
              variant="soft"
              size="compact"
              class={[
                'min-w-0 rounded-r-none pl-2',
                done() && !busy() && 'text-running',
              ]}
              type="submit"
              loading={!!busy()}
              disabled={!busy() && !done() && !ready()}
              title={
                ready()
                  ? [
                      props.hint,
                      autoMessage() && 'The message is written for you.',
                      '(⌘↵)',
                    ]
                      .filter(Boolean)
                      .join(' ')
                  : 'Nothing to commit'
              }
            >
              <Show when={done() && !busy()}>
                <span class="swap-in">
                  <DrawnCheckIcon />
                </span>
              </Show>
              <Show
                when={
                  autoMessage() &&
                  !done() &&
                  (busy() === 'write' || (!busy() && ready()))
                }
              >
                <SparkleIcon />
              </Show>
              <span class="truncate">{label()}</span>
            </Button>
            <Button
              square
              variant="soft"
              size="compact"
              class="rounded-l-none border-l border-surface"
              title="More commit actions"
              aria-haspopup="menu"
              // Nothing to commit and no message: amend would change nothing.
              disabled={!!busy() || (!ready() && !message().trim())}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                openContextMenu(r.right - 200, r.bottom + 4, menu());
              }}
            >
              <Chevron open />
            </Button>
          </div>
        </div>
      </div>
      <Show when={ownError() || props.error}>
        <Alert class="font-mono">{ownError() || props.error}</Alert>
      </Show>
    </form>
  );
}
