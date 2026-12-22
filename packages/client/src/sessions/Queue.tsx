import type { InboxItem } from '@earendil-works/pi-durable';
import { For, Show, createMemo, createSignal, onCleanup } from 'solid-js';

import type { ProjectedView } from '@bica/shared/projection';
import { SentEntry, type Sent } from '@bica/shared/transcript';
import { restoreDraft } from './drafts';
import { pushQueued, withdrawQueued } from './sessions';
import type { ComposerApi } from './Composer';
import { Button } from '@bica/ui/button/Button';
import { ArrowDownIcon, PushIcon, QueueIcon } from '@bica/ui/icons/icons';
import { SpinnerGlyph } from '@bica/ui/spinner/Spinner';
import { errorText } from '../ui/errors';
import { queuedLeft } from './queue-glide';

type Queued = Extract<InboxItem, { content: unknown }>;

export default function Queue(props: {
  id: string;
  view: ProjectedView;
  composer: () => ComposerApi | undefined;
}) {
  const items = createMemo(
    () =>
      (props.view.docs['pi.inbox']?.items ?? []).filter(
        (i): i is Queued => i.mode !== 'write',
      ),
    {
      name: 'queuedItems',
      // The view changes on every streamed token; the inbox rarely does.
      equals: (a, b) =>
        a.length === b.length && a.every((item, i) => item === b[i]),
    },
  );
  // Ids with a request in flight, so a double tap doesn't send twice.
  const [busy, setBusy] = createSignal<number[]>([]);

  const act = async (item: Queued, action: 'push' | 'edit') => {
    const id = Number(item.id);
    if (busy().includes(id)) return;
    setBusy((list) => [...list, id]);
    try {
      if (action === 'push') {
        if (!(await pushQueued(props.id, id)))
          props.composer()?.problem('Already sent');
        return;
      }
      const taken = await withdrawQueued(props.id, id);
      if (!taken) props.composer()?.problem('Already sent');
      else {
        restoreDraft(props.id, taken);
        props.composer()?.focus();
      }
    } catch (error) {
      props.composer()?.problem(errorText(error));
    } finally {
      setBusy((list) => list.filter((i) => i !== id));
    }
  };

  return (
    <Show when={items().length}>
      {/* On the composer's tray, above the box: lines, not cards. */}
      <ul class="flex flex-col pt-0.5 pb-1">
        <For each={items()} keyed={(i) => i.id}>
          {(item) => {
            // From Bica or another session: its words without the label.
            const sent = () =>
              item().entry?.kind === SentEntry.kind
                ? (item().entry!.data as Sent)
                : undefined;
            const text = () => {
              const s = sent();
              return s ? `${s.label} · ${s.text}` : textOf(item().content);
            };
            const images = () => imageCount(item().content);
            const steer = () => item().mode === 'steer';
            const pending = () => busy().includes(Number(item().id));
            let line: HTMLElement | undefined;
            onCleanup(() => line && queuedLeft(line, text()));
            return (
              <li
                class={[
                  'appear flex min-h-7 items-center gap-2 rounded-lg pl-2 text-ui transition-colors hover:bg-hover touch:min-h-10',
                  pending() && 'opacity-60',
                ]}
              >
                <span
                  class={[
                    'grid size-4 shrink-0 place-items-center [&_svg]:size-3.5',
                    steer() ? 'text-fg' : 'text-muted',
                  ]}
                  title={
                    steer()
                      ? 'Joins the run after the current turn, or the next run'
                      : 'Queued: sends when the run ends'
                  }
                >
                  {pending() ? (
                    <SpinnerGlyph />
                  ) : steer() ? (
                    <PushIcon />
                  ) : (
                    <QueueIcon />
                  )}
                </span>
                <button
                  ref={(el) => (line = el)}
                  type="button"
                  class="min-w-0 flex-1 truncate text-left text-muted"
                  title="Back to the composer"
                  disabled={pending()}
                  onClick={() => void act(item(), 'edit')}
                >
                  {text() || `${images()} image${images() === 1 ? '' : 's'}`}
                  <Show when={text() && images()}>
                    {' '}
                    · {images()} image{images() === 1 ? '' : 's'}
                  </Show>
                </button>
                <div class="flex shrink-0 items-center">
                  <Show when={!steer()}>
                    <Button
                      square
                      variant="ghost"
                      size="xs"
                      title="Send now: joins the run after the current turn"
                      disabled={pending()}
                      onClick={() => void act(item(), 'push')}
                    >
                      <PushIcon />
                    </Button>
                  </Show>
                  {/* One way out: back into the composer, to edit or clear. */}
                  <Button
                    square
                    variant="ghost"
                    size="xs"
                    title="Back to the composer"
                    disabled={pending()}
                    onClick={() => void act(item(), 'edit')}
                  >
                    <ArrowDownIcon />
                  </Button>
                </div>
              </li>
            );
          }}
        </For>
      </ul>
    </Show>
  );
}

function blocks(content: Queued['content']) {
  return typeof content === 'string'
    ? [{ type: 'text', text: content }]
    : (content as readonly { type: string; text?: string }[]);
}

function textOf(content: Queued['content']) {
  return blocks(content)
    .flatMap((b) => (b.type === 'text' && b.text ? [b.text] : []))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function imageCount(content: Queued['content']) {
  return blocks(content).filter((b) => b.type === 'image').length;
}
