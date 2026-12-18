import type { JSX } from '@solidjs/web';
import { For, Show, createEffect, onSettled } from 'solid-js';

import {
  addPhotos,
  call,
  callOver,
  endCall,
  level,
  shareSource,
  startShare,
  stopShare,
  toggleMute,
} from './voice';
import { Button } from '@bica/ui/button/Button';
import {
  CameraIcon,
  CameraOffIcon,
  CloseIcon,
  HangUpIcon,
  ImageIcon,
  MicIcon,
  MicOffIcon,
  ScreenShareIcon,
  ScreenShareOffIcon,
} from '@bica/ui/icons/icons';
import { trayClass } from '@bica/ui/settings-card/SettingsCard';

// Each bar's share of the level, so the meter has a shape at rest and moving.
const BARS = [0.5, 0.85, 1, 0.75, 0.45];
// Bar heights in px: a dot as wide as the bar, up to the box.
const REST = 4;
const MAX = 20;

/**
 * Bars that move with whoever is talking; drawn per frame, not per signal.
 * Height, not scale, so the round ends stay round: dots at rest, pills when
 * loud. Five bars in a fixed box don't move anything else. While the agent
 * works, a slow wave runs through them, so the call doesn't look dead.
 */
export function Meter(props: {
  who?: 'you' | 'voice';
  // Instead of the call's levels, e.g. dictation's mic.
  level?: () => number;
  still: boolean;
  working: boolean;
}) {
  const bars: HTMLSpanElement[] = [];
  // Mirrored for the frame loop, which runs outside any tracking scope.
  let still = true;
  let working = false;
  let read: (() => number) | undefined;
  createEffect(
    () => [props.still, props.working, props.level] as const,
    ([s, w, l]) => {
      still = s;
      working = w;
      read = l;
    },
  );
  onSettled(() => {
    // Eased towards the level, so bars glide instead of flicker.
    const shown = BARS.map(() => 0);
    let frame = requestAnimationFrame(function draw(time) {
      const loud = still
        ? 0
        : (read?.() ?? Math.max(level('you'), level('voice')));
      bars.forEach((bar, i) => {
        // About one sweep a second, left to right.
        const wave = working
          ? 0.25 * (1 + Math.sin(time * 0.005 - i * 0.9)) * 0.5
          : 0;
        const target = Math.min(1, Math.max(loud * BARS[i]! * 1.8, wave));
        shown[i]! += (target - shown[i]!) * (target > shown[i]! ? 0.5 : 0.15);
        bar.style.height = `${REST + (MAX - REST) * shown[i]!}px`;
      });
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  });
  return (
    <span
      class={[
        'flex h-5 shrink-0 items-center gap-0.5 transition-colors duration-200',
        // Green while your mic carries you, as a phone shows a live mic.
        props.who === 'voice'
          ? 'text-fg'
          : props.who === 'you'
            ? 'text-running'
            : 'text-muted',
      ]}
      aria-hidden="true"
    >
      <For each={BARS}>
        {() => (
          <span
            ref={(el) => bars.push(el)}
            class="w-1 rounded-full bg-current"
            style={{ height: `${REST}px` }}
          />
        )}
      </For>
    </span>
  );
}

/**
 * What you are saying, kept to its newest two lines: older ones slide off the
 * top, like a subtitle. The voice's words show in the transcript instead.
 */
function Caption(props: { text: string }) {
  return (
    <div class="flex max-h-[2lh] min-w-0 flex-1 flex-col justify-end overflow-hidden text-read text-muted">
      <p>
        <span class="sr-only">You: </span>
        {props.text}
      </p>
    </div>
  );
}

export default function CallBar(props: {
  id: string;
  busy: boolean;
  controls?: JSX.Element;
}) {
  return (
    <Show when={call()?.sessionId === props.id ? call() : undefined}>
      {(c) => {
        const source = shareSource();
        const state = () => {
          const now = c();
          if (callOver(now)) return now.error ?? 'Call failed';
          if (now.phase === 'connecting') return 'Connecting…';
          if (now.photoNote) return now.photoNote.text;
          if (now.muted) return 'Muted';
          if (now.micSilent) return 'No sound from your mic';
          if (now.talking === 'voice') return 'Speaking';
          return props.busy ? 'Working on it…' : 'Listening';
        };
        const working = () =>
          props.busy && c().phase === 'live' && !c().talking;
        let picker!: HTMLInputElement;
        return (
          // The composer's tray and box: the panel takes its place during a call.
          <div class={[trayClass, 'appear shadow-float']}>
            <div
              class="flex flex-col gap-1 rounded-sheet border border-line bg-surface py-2.5 pr-2.5 pl-3 shadow-raised"
              role="group"
              aria-label="Voice call"
            >
              <div class="flex min-h-8 items-center gap-3 py-1" role="status">
                <Meter
                  who={c().talking}
                  still={c().phase !== 'live' || c().muted}
                  working={working()}
                />
                <Show
                  when={c().talking === 'you' ? c().caption : undefined}
                  fallback={
                    <span
                      class={[
                        'text-read',
                        c().phase === 'error' ||
                        c().micSilent ||
                        c().photoNote?.failed
                          ? 'text-danger-ink'
                          : props.busy &&
                              c().phase === 'live' &&
                              !c().muted &&
                              c().talking !== 'voice'
                            ? 'shimmer text-muted'
                            : 'text-muted',
                      ]}
                    >
                      {state()}
                    </span>
                  }
                >
                  {(caption) => <Caption text={caption()} />}
                </Show>
                {/* What is shared, so it's never a surprise; the agent gets a
                  frame of it with each request. */}
                <Show when={c().sharing} keyed>
                  {(stream) => (
                    <video
                      ref={(el) => {
                        el.muted = true;
                        el.srcObject = stream;
                      }}
                      autoplay
                      playsinline
                      title={`The agent sees your ${source} with each request`}
                      class="appear ml-auto h-8 w-14 shrink-0 rounded-sm border border-line bg-active object-cover"
                    />
                  )}
                </Show>
              </div>
              <div class="-ml-1.5 flex items-center gap-0.5">
                {/* Where the composer has it. Shown while connecting too, so the
                  model picker doesn't move once the call is live. On a phone,
                  the picker offers the camera. */}
                <Button
                  square
                  variant="ghost"
                  size="compact"
                  title="Add a photo"
                  disabled={c().phase !== 'live'}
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
                    void addPhotos(files);
                  }}
                />
                <Button
                  square
                  variant="ghost"
                  size="compact"
                  title={
                    c().sharing
                      ? `Stop sharing your ${source}`
                      : `Share your ${source}`
                  }
                  aria-pressed={c().sharing ? 'true' : 'false'}
                  class={c().sharing ? 'bg-active' : undefined}
                  disabled={c().phase !== 'live'}
                  onClick={() =>
                    c().sharing ? stopShare() : void startShare(source)
                  }
                >
                  <Show
                    when={c().sharing}
                    fallback={
                      source === 'screen' ? <ScreenShareIcon /> : <CameraIcon />
                    }
                  >
                    {source === 'screen' ? (
                      <ScreenShareOffIcon />
                    ) : (
                      <CameraOffIcon />
                    )}
                  </Show>
                </Button>
                {props.controls}
                <div class="ml-auto" />
                <Show when={c().phase === 'live'}>
                  <Button
                    square
                    variant="ghost"
                    size="compact"
                    round
                    title={c().muted ? 'Unmute' : 'Mute'}
                    aria-pressed={c().muted ? 'true' : 'false'}
                    class={c().muted ? 'bg-active text-danger-ink' : undefined}
                    onClick={toggleMute}
                  >
                    <Show when={c().muted} fallback={<MicIcon />}>
                      <MicOffIcon />
                    </Show>
                  </Button>
                </Show>
                <Button
                  square
                  class="ml-1 [&_svg]:size-3.5 [&_svg]:stroke-[2.25]"
                  variant={callOver(c()) ? 'ghost' : 'danger'}
                  size="compact"
                  round
                  title={callOver(c()) ? 'Close' : 'End call'}
                  onClick={endCall}
                >
                  <Show when={callOver(c())} fallback={<HangUpIcon />}>
                    <CloseIcon />
                  </Show>
                </Button>
              </div>
            </div>
          </div>
        );
      }}
    </Show>
  );
}
