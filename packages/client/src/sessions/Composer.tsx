import type { JSX } from '@solidjs/web';
import {
  For,
  Show,
  createEffect,
  createSignal,
  onCleanup,
  untrack,
} from 'solid-js';

import { Meter } from '../voice/CallBar';
import { createDictation } from '../voice/dictation';
import { micInCall, micTakenNotice, useVoiceReady } from '../voice/voice';
import { imageUrl, toPromptImage } from './images';
import type { PromptImage } from '@bica/shared/protocol';
import { imageMarker, imageMarkers } from '@bica/shared/images';
import Alert from '../ui/Alert';
import { createDropZone } from '@bica/ui/drop-zone/DropZone';
import { Button } from '@bica/ui/button/Button';
import {
  ArrowUpIcon,
  CheckIcon,
  CloseIcon,
  ImageIcon,
  MicIcon,
  QueueIcon,
  StopIcon,
  VoiceIcon,
} from '@bica/ui/icons/icons';
import { SpinnerGlyph } from '@bica/ui/spinner/Spinner';
import Chevron from '@bica/ui/chevron/Chevron';
import { Kbd } from '@bica/ui/kbd/Kbd';
import { OptionList, optionClass } from '@bica/ui/option/Option';
import { MenuPopover } from '@bica/ui/menu-popover/MenuPopover';
import { errorText } from '../ui/errors';
import { isTouch } from '../ui/layout';
import { trayClass } from '@bica/ui/settings-card/SettingsCard';

// `ref` is the n of its `[Image #n]` marker. While it's still being read,
// `data` is empty and `preview` shows the file as picked.
type Attached = PromptImage & { id: number; ref: number; preview?: string };
let nextId = 0;
let nextMenu = 0;

// Prompts sent from this browser, oldest first, shared by every composer.
const HISTORY_KEY = 'prompt-history';
function readHistory(): string[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
  } catch {
    return [];
  }
}
function remember(prompt: string) {
  // Huge prompts would fill localStorage's few megabytes.
  if (prompt.length > 20_000) return;
  const list = readHistory().filter((p) => p !== prompt);
  list.push(prompt);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(-200)));
  } catch {}
}

// What's typed, kept per session so it neither follows you to the next one
// nor dies with a reload. Images stay in memory, since they're too big.
type Draft = { text: string; pastes: [number, string][] };
function draftKey(key: string) {
  return `draft:${key}`;
}
function readDraft(key: string): Draft {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey(key)) ?? 'null');
    if (draft) return draft;
  } catch {}
  return { text: '', pastes: [] };
}
function writeDraft(key: string, draft: Draft) {
  try {
    if (draft.text.trim())
      localStorage.setItem(draftKey(key), JSON.stringify(draft));
    else localStorage.removeItem(draftKey(key));
  } catch {}
}
const draftImages = new Map<string, Attached[]>();

const foldedPaste = /\[Pasted text #(\d+) · \d+ lines\]/g;

export interface ComposerApi {
  // Puts a prompt taken back from the queue into the box, after what's typed.
  restore: (prompt: string, images: PromptImage[]) => void;
  problem: (message: string) => void;
}

export default function Composer(props: {
  // steer: join the current run after its step, instead of queuing.
  // alternate: sent through the `alternate` entry in the send menu.
  onSend: (
    prompt: string,
    images: PromptImage[],
    steer: boolean,
    alternate: boolean,
  ) => Promise<unknown>;
  // Where the draft is kept, e.g. the session id.
  draft: string;
  placeholder?: string;
  // Next to attach, e.g. the model picker.
  controls?: JSX.Element;
  // Starts a voice call. Its button takes the send spot while the box is
  // empty, since a call and a typed prompt rarely go together.
  onCall?: () => void;
  // Another way to send, under the send button's chevron, e.g. Schedule.
  alternate?: { label: string; hint: string; icon: JSX.Element };
  // On the tray above the box, e.g. the queued prompts.
  top?: JSX.Element;
  // On the tray under the box, e.g. where the session runs.
  bottom?: JSX.Element;
  // A run is working: sending steers, ⌘Enter queues, and a stop button shows.
  busy?: boolean;
  onStop?: () => Promise<unknown>;
  ref?: (api: ComposerApi) => void;
}) {
  const [images, setImages] = createSignal<Attached[]>([]);
  const [problem, setProblem] = createSignal('');
  const [stopping, setStopping] = createSignal(false);
  // Prompts with images still on their way to the server, slow on a phone.
  const [uploading, setUploading] = createSignal(0, { name: 'uploading' });
  const reading = new Set<Promise<unknown>>();
  // Whether there's anything to send: the send button wakes up when there is.
  const [typed, setTyped] = createSignal(false, { name: 'composerTyped' });
  const empty = () => !typed() && !images().length;
  // Working with nothing typed: the send button stops instead.
  const stopHere = () => !!props.busy && !!props.onStop && empty();
  // Without the sign-in voice needs, or with voice off in Settings, calls
  // and dictation don't show at all.
  const voiceReady = useVoiceReady();
  const canCall = () => !!props.onCall && voiceReady();
  // Idle with nothing typed: the send button starts a voice call instead.
  const callHere = () => canCall() && !props.busy && empty();
  // A call on another session has the mic: call and dictate stay where they
  // are but faded, and a tap says why, rather than hanging that call up.
  const micTaken = () => voiceReady() && micInCall();
  const call = () => (micTaken() ? micTakenNotice() : props.onCall?.());
  // More than one way to send: send grows a menu. With an alternate it
  // stays split while empty, unless a call holds the spot, so typing only
  // wakes it instead of changing its shape.
  const split = () =>
    props.busy ? !empty() : !!props.alternate && !callHere();
  // Working with nothing typed, where stop holds the send spot.
  const callAside = () => canCall() && !!props.busy && empty();
  let picker!: HTMLInputElement;
  let textarea!: HTMLTextAreaElement;
  let sendMenu: HTMLDivElement | undefined;
  const sendMenuId = `send-menu-${++nextMenu}`;
  // Long pastes show as a short marker and go out in full.
  const pastes = new Map<number, string>();
  const unfold = (text: string) =>
    text.replace(foldedPaste, (marker, n) => pastes.get(Number(n)) ?? marker);
  // Where ↑/↓ is in the history, and what was typed before; null while typing.
  let browsing: { list: string[]; index: number; draft: string } | null = null;
  let lastEscape = 0;
  // What a held ↑/↓ is doing, so holding never crosses from lines into history.
  let hold: 'caret' | 'history' = 'caret';

  // The caret lands where the same key goes on through the history.
  const showText = (text: string, caret: 'start' | 'end') => {
    textarea.value = text;
    const at = caret === 'start' ? 0 : text.length;
    textarea.setSelectionRange(at, at);
    save();
  };

  const save = (key = props.draft) => {
    setTyped(!!textarea.value.trim());
    writeDraft(key, { text: textarea.value, pastes: [...pastes] });
  };

  createEffect(
    () => props.draft,
    (now, before) => {
      if (before) {
        save(before);
        draftImages.set(before, untrack(images));
      }
      const draft = readDraft(now);
      textarea.value = draft.text;
      setTyped(!!textarea.value.trim());
      pastes.clear();
      for (const [n, text] of draft.pastes) pastes.set(n, text);
      browsing = null;
      setImages(draftImages.get(now) ?? []);
      draftImages.delete(now);
      setProblem('');
    },
  );

  const api: ComposerApi = {
    restore(prompt, restored) {
      // Numbered past what the box holds already, markers and all.
      const base = nextRef() - 1;
      const refs = new Set(restored.flatMap((i) => i.ref ?? []));
      if (base)
        prompt = prompt.replace(imageMarkers, (m, n) =>
          refs.has(Number(n)) ? imageMarker(Number(n) + base) : m,
        );
      if (prompt)
        textarea.value = textarea.value.trim()
          ? `${textarea.value.trimEnd()}\n\n${prompt}`
          : prompt;
      let next = base + Math.max(0, ...refs);
      if (restored.length)
        setImages((list) => [
          ...list,
          ...restored.map((i) => ({
            ...i,
            id: ++nextId,
            ref: i.ref === undefined ? ++next : i.ref + base,
          })),
        ]);
      textarea.focus();
      textarea.setSelectionRange(textarea.value.length, textarea.value.length);
      save();
    },
    problem: setProblem,
  };

  const stop = async () => {
    if (!props.onStop || stopping()) return;
    setStopping(true);
    setProblem('');
    try {
      await props.onStop();
    } catch (error) {
      setProblem(errorText(error));
    } finally {
      setStopping(false);
    }
  };

  // Phones only: their keyboards' own dictation is the weak spot.
  const touch = isTouch();
  const dictation = createDictation((text) => {
    const before = textarea.value.slice(0, textarea.selectionStart);
    const space = before && !/\s$/.test(before) ? ' ' : '';
    textarea.setRangeText(
      space + text,
      textarea.selectionStart,
      textarea.selectionEnd,
      'end',
    );
    save();
  });
  const dictating = () => dictation.phase() !== 'idle';
  const dictate = () => {
    if (dictation.phase() === 'idle' && micTaken()) return micTakenNotice();
    setProblem('');
    dictation.toggle()?.catch((error) => setProblem(errorText(error)));
  };

  const drop = createDropZone({
    accept: 'image/',
    noun: 'image',
    onFiles: (files) => attach(files),
  });

  // One past the highest number in use, so a marker never means two images.
  const nextRef = () =>
    1 +
    Math.max(
      0,
      ...untrack(images).map((i) => i.ref),
      ...[...textarea.value.matchAll(imageMarkers)].map((m) => Number(m[1])),
    );

  // At the caret, spaced from the words around it.
  const insert = (text: string) => {
    const { selectionStart: from, selectionEnd: to, value } = textarea;
    const before = from && !/\s$/.test(value.slice(0, from)) ? ' ' : '';
    const after = /^\s/.test(value.slice(to)) ? '' : ' ';
    const full = before + text + after;
    // execCommand keeps it in the undo history; setRangeText doesn't.
    if (
      document.activeElement !== textarea ||
      !document.execCommand('insertText', false, full)
    )
      textarea.setRangeText(full, from, to, 'end');
    save();
  };

  // A picked image's marker goes with it, and the space before it.
  const unmark = (ref: number) => {
    const value = textarea.value.replace(
      new RegExp(` ?\\[Image #${ref}\\]`),
      '',
    );
    if (value !== textarea.value) {
      textarea.value = value;
      save();
    }
  };

  // Changes it in whichever draft holds it now, since reading can outlast
  // a switch to another session.
  const update = (id: number, change: (i: Attached) => Attached | null) => {
    const apply = (list: Attached[]) =>
      list.flatMap((i) => (i.id === id ? (change(i) ?? []) : [i]));
    setImages(apply);
    for (const [key, list] of draftImages) draftImages.set(key, apply(list));
  };

  // Each image shows at once, from the file, while it's read and shrunk:
  // a photo on a phone takes a few seconds.
  const attach = (files: File[]) => {
    setProblem('');
    let ref = nextRef();
    const slots = files.map((file) => ({
      file,
      image: {
        id: ++nextId,
        ref: ref++,
        mimeType: file.type,
        data: '',
        preview: URL.createObjectURL(file),
      } satisfies Attached,
    }));
    insert(slots.map((s) => imageMarker(s.image.ref)).join(' '));
    setImages((list) => [...list, ...slots.map((s) => s.image)]);
    for (const { file, image } of slots) {
      const done = toPromptImage(file)
        .then((read) => update(image.id, (i) => ({ ...i, ...read })))
        .catch((error) => {
          update(image.id, () => null);
          unmark(image.ref);
          setProblem(errorText(error));
        })
        .finally(() => {
          URL.revokeObjectURL(image.preview);
          reading.delete(done);
        });
      reading.add(done);
    }
  };

  const send = async (steer: boolean, alternate = false) => {
    const key = props.draft;
    if (reading.size) {
      setUploading((n) => n + 1);
      await Promise.all(reading);
      setUploading((n) => n - 1);
      if (props.draft !== key) return;
    }
    const typed = textarea.value.trim();
    const sentPastes = [...pastes];
    const prompt = unfold(typed);
    const sent = images();
    if (!prompt && !sent.length) return;
    // Cleared up front so typing can go on; put back if it fails.
    textarea.value = '';
    save();
    browsing = null;
    setImages([]);
    setProblem('');
    if (sent.length) setUploading((n) => n + 1);
    try {
      await props.onSend(
        prompt,
        sent.map(({ mimeType, data, ref }) => ({ mimeType, data, ref })),
        steer,
        alternate,
      );
      if (prompt) remember(prompt);
      if (props.draft === key && !textarea.value.includes('[Pasted text #'))
        pastes.clear();
    } catch (error) {
      console.error(error);
      if (props.draft !== key) {
        // Moved on to another session meanwhile: back into its own draft.
        if (!readDraft(key).text)
          writeDraft(key, { text: typed, pastes: sentPastes });
        return;
      }
      if (!textarea.value) textarea.value = typed;
      save();
      setImages((list) => [...sent, ...list]);
    } finally {
      if (sent.length) setUploading((n) => n - 1);
    }
  };

  return (
    // BoardUI's grey tray holding the white box, as its Composer Panel
    // does: queued prompts and warnings sit on it above the box, and where
    // the session runs under it. It floats over the transcript.
    <div class={[trayClass, 'shadow-float']}>
      <div class="flex flex-col px-1">{props.top}</div>
      <form
        ref={() => props.ref?.(api)}
        {...drop.handlers}
        class="@container/composer relative flex flex-col gap-1 rounded-sheet border border-line bg-surface py-2.5 pr-2.5 pl-3 shadow-raised transition-[border-color,box-shadow] duration-200 ease-out focus-within:border-line-strong focus-within:ring-3 focus-within:ring-accent/12"
        onSubmit={(e) => {
          e.preventDefault();
          void send(!!props.busy);
        }}
      >
        <Show when={images().length}>
          <div class="flex flex-wrap gap-2 pt-1.5">
            <For each={images()} keyed={(i) => i.id}>
              {(image) => (
                <div class="group/img appear relative">
                  <img
                    src={image().data ? imageUrl(image()) : image().preview}
                    alt=""
                    class={[
                      'size-14 rounded-lg border border-line bg-well object-cover transition-opacity duration-200',
                      !image().data && 'opacity-50',
                    ]}
                  />
                  <Show when={!image().data}>
                    <span class="absolute inset-0 grid place-items-center text-fg">
                      <SpinnerGlyph />
                    </span>
                  </Show>
                  <span class="absolute bottom-0.5 left-0.5 rounded-sm bg-bg/80 px-1 text-meta text-fg tabular-nums">
                    #{image().ref}
                  </span>
                  <button
                    type="button"
                    class="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full border border-line bg-surface text-muted shadow-control transition-[color,scale,opacity] duration-150 ease-out hover:text-fg motion-safe:active:scale-90 touch:size-7 [&_svg]:size-3"
                    title="Remove image"
                    onClick={() => {
                      setImages((list) =>
                        list.filter((i) => i.id !== image().id),
                      );
                      unmark(image().ref);
                    }}
                  >
                    <CloseIcon />
                  </button>
                </div>
              )}
            </For>
          </div>
        </Show>
        <textarea
          ref={(el) => (textarea = el)}
          name="prompt"
          rows="1"
          readonly={dictating()}
          class={[
            'max-h-[40vh] min-h-8 resize-none bg-transparent py-1 text-read outline-none transition-opacity duration-200 [field-sizing:content] placeholder:text-muted',
            dictating() && 'opacity-40',
          ]}
          placeholder={
            props.busy
              ? 'Message the agent…'
              : (props.placeholder ?? 'Ask anything…')
          }
          onInput={() => {
            browsing = null;
            save();
          }}
          onPaste={(e) => {
            // Screenshots and copied images arrive as files.
            const files = [...(e.clipboardData?.items ?? [])].flatMap(
              (item) => {
                const file =
                  item.kind === 'file' && item.type.startsWith('image/')
                    ? item.getAsFile()
                    : null;
                return file ? [file] : [];
              },
            );
            if (files.length) {
              e.preventDefault();
              attach(files);
              return;
            }
            const text = e.clipboardData?.getData('text/plain') ?? '';
            const lines = text.split('\n').length;
            if (lines <= 15 && text.length <= 2000) return;
            e.preventDefault();
            const n = pastes.size + 1;
            pastes.set(n, text);
            const marker = `[Pasted text #${n} · ${lines} lines]`;
            // execCommand keeps the paste in the undo history; setRangeText doesn't.
            if (!document.execCommand('insertText', false, marker))
              textarea.setRangeText(
                marker,
                textarea.selectionStart,
                textarea.selectionEnd,
                'end',
              );
            save();
          }}
          onKeyDown={(e) => {
            if (e.isComposing) return;
            if (e.key === 'Escape' && props.busy && props.onStop) {
              // Twice, so closing something with Esc can't stop a run by accident.
              if (e.timeStamp - lastEscape < 500) {
                lastEscape = 0;
                void stop();
              } else lastEscape = e.timeStamp;
              return;
            }
            const box = e.currentTarget;
            const caret = box.selectionStart;
            const noSelection = caret === box.selectionEnd;
            const plain = !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey;
            // A marker goes in one Backspace, and its image with it, as in Codex.
            if (e.key === 'Backspace' && plain && noSelection) {
              const marker = /\[Image #(\d+)\]$/.exec(
                box.value.slice(0, caret),
              );
              const image =
                marker && images().find((i) => i.ref === Number(marker[1]));
              if (image) {
                e.preventDefault();
                box.setSelectionRange(caret - marker[0].length, caret);
                if (!document.execCommand('delete'))
                  box.setRangeText('', box.selectionStart, caret, 'end');
                setImages((list) => list.filter((i) => i.id !== image.id));
                save();
                return;
              }
            }
            // History only from the very start or end, so ↑/↓ elsewhere moves lines.
            const arrow = e.key === 'ArrowUp' || e.key === 'ArrowDown';
            const canSwitch = !e.repeat || hold === 'history';
            if (arrow) hold = 'caret';
            if (
              e.key === 'ArrowUp' &&
              plain &&
              noSelection &&
              canSwitch &&
              caret === 0
            ) {
              browsing ??= {
                list: readHistory(),
                index: -1,
                draft: box.value,
              };
              const index =
                (browsing.index === -1
                  ? browsing.list.length
                  : browsing.index) - 1;
              if (index < 0) return;
              e.preventDefault();
              hold = 'history';
              browsing.index = index;
              showText(browsing.list[index]!, 'start');
              return;
            }
            if (
              e.key === 'ArrowDown' &&
              plain &&
              noSelection &&
              browsing &&
              canSwitch &&
              caret === box.value.length
            ) {
              e.preventDefault();
              hold = 'history';
              const index = browsing.index + 1;
              if (index >= browsing.list.length) {
                showText(browsing.draft, 'end');
                browsing = null;
              } else {
                browsing.index = index;
                showText(browsing.list[index]!, 'end');
              }
              return;
            }
            // Steering is the default while it works, as in Pi, Codex, and
            // Cursor: a new prompt is nearly always about the work at hand.
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void send(false);
              return;
            }
            // On touch keyboards Enter is the only way to add a newline.
            if (e.key === 'Enter' && !e.shiftKey && !isTouch()) {
              e.preventDefault();
              void send(!!props.busy);
            }
          }}
        />
        <Show when={problem()}>
          <Alert>{problem()}</Alert>
        </Show>
        <div class="-ml-1.5 flex items-center gap-0.5">
          <div class={dictating() ? 'hidden' : 'contents'}>
            <Button
              square
              variant="ghost"
              size="compact"
              title="Attach images"
              onClick={() => picker.click()}
            >
              <ImageIcon />
            </Button>
            <input
              ref={(el) => (picker = el)}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                const files = [...(e.currentTarget.files ?? [])];
                // Cleared so picking the same file again still fires.
                e.currentTarget.value = '';
                attach(files);
              }}
            />
            {props.controls}
          </div>
          <Show when={dictating()}>
            <div class="appear flex min-w-0 items-center gap-2.5 pl-1.5">
              <Show
                when={dictation.phase() === 'recording'}
                fallback={<span class="shimmer text-ui">Writing it out…</span>}
              >
                <Button
                  square
                  variant="ghost"
                  size="compact"
                  round
                  title="Discard the recording"
                  onClick={dictation.cancel}
                >
                  <CloseIcon />
                </Button>
                <Meter
                  who="you"
                  still={false}
                  working={false}
                  level={dictation.level}
                />
                <Elapsed since={dictation.started()} />
              </Show>
            </div>
          </Show>
          <div class="ml-auto" />
          <Button
            square
            size="compact"
            round
            hidden={!touch || !voiceReady()}
            class={micTaken() && !dictating() ? 'opacity-40' : undefined}
            aria-disabled={micTaken() && !dictating() ? 'true' : undefined}
            variant={dictation.phase() === 'recording' ? 'primary' : undefined}
            title={
              dictation.phase() === 'recording'
                ? 'Done, write it out'
                : 'Dictate'
            }
            aria-pressed={dictation.phase() === 'recording' ? 'true' : 'false'}
            loading={dictation.phase() === 'transcribing'}
            onClick={dictate}
          >
            <Show
              when={dictation.phase() === 'recording'}
              fallback={<MicIcon />}
            >
              <CheckIcon />
            </Show>
          </Button>
          <Button
            square
            variant="ghost"
            size="compact"
            title="Voice call"
            hidden={!callAside() || dictating()}
            class={micTaken() ? 'opacity-40' : undefined}
            aria-disabled={micTaken() ? 'true' : undefined}
            onClick={call}
          >
            <VoiceIcon />
          </Button>
          {/* One control in the send spot, after ChatGPT's. Nothing typed:
            a voice call, or stop while working. Something typed: send, or
            a split button when there's another way to send it, with Queue,
            the alternate, and Stop under the chevron, the only way to any
            of them on a phone. The buttons stay mounted and only their icon
            and width change, so switching never pops a new button in. */}
          {/* One shape that clips both buttons, so the chevron widens it
            from a circle into a pill instead of popping in beside it. */}
          <div
            hidden={dictating()}
            // Faded while there's nothing to send, solid once there is. Only
            // this shape is round: a round button inside would leave a notch
            // while the chevron shrinks.
            class={[
              'ml-1 flex overflow-hidden rounded-full transition-[opacity,scale] duration-150 ease-out',
              empty() &&
                !stopHere() &&
                (!callHere() || micTaken()) &&
                'opacity-50',
            ]}
            style={{ 'anchor-name': `--${sendMenuId}` }}
          >
            {/* Blue only with something to send: the call and stop that
              hold the spot while it's empty are plain actions. */}
            <Button
              square
              // Round while it stands alone, raised like BoardUI's mic button.
              class={empty() ? 'rounded-full!' : 'rounded-none!'}
              variant={empty() ? 'secondary' : 'primary'}
              size="compact"
              type={stopHere() || callHere() ? 'button' : 'submit'}
              title={
                stopHere()
                  ? 'Stop (Esc twice)'
                  : callHere()
                    ? 'Voice call'
                    : props.busy
                      ? 'Send now, into this run'
                      : 'Send'
              }
              loading={stopHere() ? stopping() : uploading() > 0}
              aria-disabled={
                empty() && !stopHere() && (!callHere() || micTaken())
                  ? 'true'
                  : undefined
              }
              onClick={() => {
                if (stopHere()) void stop();
                else if (callHere()) call();
              }}
            >
              {/* Every icon stays, stacked, and they crossfade. */}
              <span class="grid place-items-center *:col-start-1 *:row-start-1 *:transition-[opacity,scale] *:duration-200 *:ease-out">
                <span
                  class={[
                    '[&_svg]:size-3',
                    stopHere()
                      ? 'opacity-100'
                      : 'opacity-0 motion-safe:scale-50',
                  ]}
                >
                  <StopIcon />
                </span>
                <span
                  class={[
                    '[&_svg]:size-4',
                    callHere()
                      ? 'opacity-100'
                      : 'opacity-0 motion-safe:scale-50',
                  ]}
                >
                  <VoiceIcon />
                </span>
                <span
                  class={[
                    '[&_svg]:size-3.5 [&_svg]:stroke-[2.5]',
                    stopHere() || callHere()
                      ? 'opacity-0 motion-safe:scale-50'
                      : 'opacity-100',
                  ]}
                >
                  <ArrowUpIcon />
                </span>
              </span>
            </Button>
            <Button
              square
              class={[
                'relative overflow-hidden rounded-none! transition-[width] duration-200 ease-out',
                'before:absolute before:inset-y-1.5 before:left-0 before:w-px before:bg-bg/25',
                split() ? 'w-6! touch:w-8!' : 'w-0!',
              ]}
              variant={empty() ? 'secondary' : 'primary'}
              size="compact"
              title="More ways to send"
              aria-haspopup="menu"
              aria-hidden={split() ? undefined : 'true'}
              tabindex={split() ? undefined : -1}
              popovertarget={sendMenuId}
            >
              <Chevron
                class={[
                  '-rotate-90 transition-opacity duration-200 [&_svg]:size-3',
                  split() ? 'opacity-100' : 'opacity-0',
                ]}
              />
            </Button>
          </div>
          <MenuPopover
            ref={(el) => (sendMenu = el)}
            id={sendMenuId}
            label="More ways to send"
            place="top-end"
            width="sm"
          >
            <OptionList>
              <Show when={props.busy}>
                <button
                  type="button"
                  class={optionClass}
                  onClick={() => {
                    sendMenu?.hidePopover();
                    void send(false);
                  }}
                >
                  <QueueIcon />
                  <span class="flex-1">
                    Queue
                    <span class="block text-meta text-muted">
                      Sends when the run ends
                    </span>
                  </span>
                  <Kbd subtle class="-mr-1">
                    ⌘Enter
                  </Kbd>
                </button>
              </Show>
              <Show when={props.alternate}>
                {(a) => (
                  <button
                    type="button"
                    class={optionClass}
                    onClick={() => {
                      sendMenu?.hidePopover();
                      void send(false, true);
                    }}
                  >
                    {a().icon}
                    <span class="flex-1">
                      {a().label}
                      <span class="block text-meta text-muted">{a().hint}</span>
                    </span>
                  </button>
                )}
              </Show>
              <Show when={props.busy && props.onStop}>
                <button
                  type="button"
                  class={optionClass}
                  onClick={() => {
                    sendMenu?.hidePopover();
                    void stop();
                  }}
                >
                  <span class="grid size-4 place-items-center [&_svg]:size-2.5">
                    <StopIcon />
                  </span>
                  <span class="flex-1">
                    Stop
                    <span class="block text-meta text-muted">
                      Ends the run now
                    </span>
                  </span>
                  <Kbd subtle class="-mr-1">
                    Esc Esc
                  </Kbd>
                </button>
              </Show>
            </OptionList>
          </MenuPopover>
        </div>
        <drop.Overlay />
      </form>
      {props.bottom}
    </div>
  );
}

// A recording's length, m:ss, ticking each second.
function Elapsed(props: { since: number }) {
  const [now, setNow] = createSignal(Date.now(), { name: 'dictationNow' });
  const timer = setInterval(() => setNow(Date.now()), 1000);
  onCleanup(() => clearInterval(timer));
  const seconds = () => Math.max(0, Math.floor((now() - props.since) / 1000));
  return (
    <span class="text-ui text-muted tabular-nums">
      {Math.floor(seconds() / 60)}:{String(seconds() % 60).padStart(2, '0')}
    </span>
  );
}
