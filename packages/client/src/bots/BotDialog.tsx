import { useNavigate } from '@solidjs/router';
import { For, Show, createEffect, createSignal } from 'solid-js';

import { BOT_COLORS, type BotColor } from '@bica/shared/bots';
import type { BotFiles } from '@bica/shared/protocol';
import {
  BOT_FILES,
  BOT_SWATCH,
  createBot,
  deleteBot,
  readBotFiles,
  updateBot,
  useBotSession,
  useBots,
} from './bots';
import Alert from '../ui/Alert';
import { Button } from '@bica/ui/button/Button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@bica/ui/dialog/Dialog';
import { Field, FieldDescription, FieldLabel } from '@bica/ui/field/Field';
import { TextField } from '@bica/ui/text-field/TextField';
import { Textarea } from '@bica/ui/textarea/Textarea';
import { DrawnCheckIcon } from '@bica/ui/icons/icons';
import { errorText } from '../ui/errors';
import { isTouch } from '../ui/layout';
import { paths } from '../router';

const [open, setOpen] = createSignal(false);
const [botId, setBotId] = createSignal<string>();
const [confirming, setConfirming] = createSignal(false);

/**
 * Opens the bot dialog: a new bot with no id, else that bot's edit form, or
 * its delete confirmation with `{ delete: true }`.
 */
export function openBotDialog(id?: string, opts?: { delete?: boolean }) {
  setBotId(id);
  setConfirming(!!opts?.delete);
  setOpen(true);
}

const FILE_KEYS = ['instructions', 'soul', 'user'] as const;
const FILE_LABELS: Record<keyof BotFiles, string> = {
  instructions: 'Instructions',
  soul: 'Soul',
  user: 'About you',
};
const FILE_HINTS: Record<keyof BotFiles, string> = {
  instructions: 'What it does and how it works.',
  soul: 'How it talks: its tone, opinions, and boundaries.',
  user: 'What it knows about you, as Always, Never, and Prefer lines. It adds to this as it learns.',
};
const EMPTY_FILES: BotFiles = { instructions: '', soul: '', user: '' };

/**
 * Makes and edits bots (docs/bots.md), mounted once in App.tsx. Editing
 * also edits the files in its home; each saves only when the bot hasn't
 * changed it since the dialog read it.
 */
export default function BotDialog() {
  const bots = useBots();
  const navigate = useNavigate();
  const bot = () => bots().find((b) => b.id === botId());
  const session = useBotSession(botId);
  const [name, setName] = createSignal('', { name: 'botName' });
  const [color, setColor] = createSignal<BotColor>('blue', {
    name: 'botColor',
  });
  const [workspace, setWorkspace] = createSignal('', { name: 'botWorkspace' });
  const [home, setHome] = createSignal('', { name: 'botHome' });
  // What the files held when the dialog read them, and what's typed now.
  const [read, setRead] = createSignal<BotFiles>(EMPTY_FILES, {
    name: 'botFilesRead',
  });
  const [files, setFiles] = createSignal<BotFiles>(EMPTY_FILES, {
    name: 'botFiles',
  });
  const [loaded, setLoaded] = createSignal(false, { name: 'botFilesLoaded' });
  const [error, setError] = createSignal('', { name: 'botError' });
  const [busy, setBusy] = createSignal(false, { name: 'botBusy' });

  // Filled on open, so a feed update mid-edit doesn't undo what you typed.
  const fill = () => {
    setError('');
    setLoaded(false);
    setRead(EMPTY_FILES);
    setFiles(EMPTY_FILES);
    const b = bot();
    setName(b?.name ?? '');
    setColor(
      b?.color ??
        BOT_COLORS.find((c) => !bots().some((o) => o.color === c)) ??
        BOT_COLORS[bots().length % BOT_COLORS.length]!,
    );
    setWorkspace(b?.workspace ?? '');
    setHome(b?.home ?? '');
    if (!b) return;
    const id = b.id;
    readBotFiles(id)
      .then((f) => {
        if (botId() !== id) return;
        setRead(f);
        setFiles(f);
        setLoaded(true);
      })
      .catch((err: unknown) => setError(errorText(err)));
  };
  createEffect(open, (o) => {
    if (o) fill();
  });

  const save = async (e: SubmitEvent) => {
    e.preventDefault();
    if (!name().trim() || !workspace().trim()) return;
    const edit = {
      name: name().trim(),
      color: color(),
      workspace: workspace().trim(),
      home: home().trim() || null,
    };
    setBusy(true);
    setError('');
    try {
      const b = bot();
      if (b) {
        const changed = Object.fromEntries(
          FILE_KEYS.filter((k) => files()[k] !== read()[k]).map((k) => [
            k,
            { before: read()[k], text: files()[k] },
          ]),
        );
        await updateBot(b.id, {
          ...edit,
          files: loaded() ? changed : undefined,
        });
        setOpen(false);
      } else {
        const id = await createBot(edit);
        setOpen(false);
        navigate(paths.b(id)());
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const b = bot();
    if (!b) return;
    const open = session() && location.pathname === paths.s(session()!.id)();
    setBusy(true);
    try {
      await deleteBot(b.id);
      setOpen(false);
      if (open) navigate(paths(), { replace: true });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const title = () => {
    const b = bot();
    if (!b) return 'New bot';
    return confirming() ? `Delete ${b.name}?` : `Edit ${b.name}`;
  };

  return (
    <Dialog open={open()} onOpenChange={setOpen}>
      <DialogContent size={confirming() ? 'md' : 'lg'}>
        <DialogHeader title={title()} />
        <Show
          when={!confirming()}
          fallback={
            <DialogBody class="flex flex-col gap-3 text-fg">
              <Show when={error()}>
                <Alert>{error()}</Alert>
              </Show>
              <p>
                Its session and the sessions in its workspace are archived, and
                their terminals close. Sessions it started in projects stay, and
                are yours.
              </p>
              <p class="text-muted">
                Its files stay in{' '}
                <bdi class="font-mono text-meta break-all">
                  {bot()?.homePath}
                </bdi>
                .
              </p>
            </DialogBody>
          }
        >
          {/* Outside the scroller, so it shows however far down you are. */}
          <Show when={error()}>
            <div class="mx-4 shrink-0">
              <Alert>{error()}</Alert>
            </div>
          </Show>
          <DialogBody>
            <form
              id="bot-dialog"
              class="flex flex-col gap-4 text-fg *:shrink-0"
              onSubmit={save}
            >
              <TextField
                label="Name"
                value={name()}
                onInput={setName}
                placeholder="Ada"
                required
                autofocus={!bot() && !isTouch()}
              />
              <fieldset>
                <legend class="mb-2 font-medium">Color</legend>
                {/* On a phone the colors share one line of 44px targets. */}
                <div
                  class="flex flex-wrap gap-2 max-sm:touch:-mx-1 max-sm:touch:grid max-sm:touch:grid-cols-8 max-sm:touch:gap-0"
                  role="radiogroup"
                >
                  <For each={BOT_COLORS}>
                    {(c) => (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={color() === c ? 'true' : 'false'}
                        aria-label={c}
                        title={c}
                        class="group/swatch grid size-7 place-items-center rounded-full touch:size-11 max-sm:touch:w-full"
                        onClick={() => setColor(c)}
                      >
                        <span
                          class={[
                            'grid size-7 place-items-center rounded-full text-paper ring-offset-2 ring-offset-panel transition-shadow touch:size-9 [&_svg]:size-4',
                            BOT_SWATCH[c],
                            color() === c
                              ? 'ring-2 ring-fg'
                              : 'group-hover/swatch:ring-2 group-hover/swatch:ring-line-strong',
                          ]}
                        >
                          <Show when={color() === c}>
                            <DrawnCheckIcon />
                          </Show>
                        </span>
                      </button>
                    )}
                  </For>
                </div>
              </fieldset>
              <TextField
                label="Workspace"
                value={workspace()}
                onInput={setWorkspace}
                placeholder="~/Repos"
                hint="The folder that holds your projects. Sessions it starts outside a project run here."
                required
              />
              <TextField
                label="Home"
                value={home()}
                onInput={setHome}
                placeholder="In Bica's data folder"
                hint="Where its instructions and memory files live, such as a folder in your notes vault."
              />
              <Show when={bot()}>
                <For each={FILE_KEYS}>
                  {(k) => (
                    <Field>
                      <FieldLabel class="gap-1.5">
                        {FILE_LABELS[k]}
                        <span class="text-meta font-normal text-muted">
                          {BOT_FILES[k]}
                        </span>
                      </FieldLabel>
                      <Textarea
                        autoResize
                        class="w-full [&_textarea]:max-h-80 [&_textarea]:min-h-20"
                        value={files()[k]}
                        disabled={!loaded()}
                        placeholder={loaded() ? 'Empty' : 'Reading…'}
                        onValueChange={(value: string) =>
                          setFiles({ ...files(), [k]: value })
                        }
                      />
                      <FieldDescription>{FILE_HINTS[k]}</FieldDescription>
                    </Field>
                  )}
                </For>
              </Show>
            </form>
          </DialogBody>
        </Show>
        <DialogFooter>
          <Show
            when={!confirming()}
            fallback={
              <>
                <Button
                  variant="ghost"
                  size="small"
                  onClick={() => setConfirming(false)}
                >
                  Cancel
                </Button>
                <Button
                  size="small"
                  variant="danger"
                  loading={busy()}
                  onClick={remove}
                >
                  Delete
                </Button>
              </>
            }
          >
            <Show when={bot()}>
              <Button
                variant="ghost"
                size="small"
                class="mr-auto"
                onClick={() => setConfirming(true)}
              >
                Delete bot
              </Button>
            </Show>
            <Button
              size="small"
              variant="primary"
              type="submit"
              form="bot-dialog"
              loading={busy()}
              disabled={!name().trim() || !workspace().trim()}
            >
              {bot() ? 'Save' : 'Create'}
            </Button>
          </Show>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
