import { useLocation } from '@solidjs/router';
import { Show, createMemo } from 'solid-js';

import { useTopicWhenReady } from '../socket/socket';
import { paths, pageOf } from '../router';
import { Meter } from './CallBar';
import { call, endCall, toggleMute } from './voice';
import { Button } from '@bica/ui/button/Button';
import {
  CloseIcon,
  HangUpIcon,
  MicIcon,
  MicOffIcon,
} from '@bica/ui/icons/icons';
import { isBusy } from '@bica/shared/status';

/**
 * The call, seen from anywhere else in the app: it goes on when you leave its
 * session, so the top bar keeps it in reach, as a phone keeps a call in its
 * status bar. Its session's page has the full call panel instead.
 */
export default function CallPill() {
  const location = useLocation();
  // Not `useSessions`: the top bar is also the page's loading frame, which
  // mustn't wait on anything.
  const sessions = useTopicWhenReady('sessions', () => ({}));
  const shown = createMemo(
    () => {
      const c = call();
      if (!c?.sessionId) return undefined;
      const page = pageOf(location);
      return page.kind === 's' && page.id === c.sessionId ? undefined : c;
    },
    { name: 'callPill' },
  );
  return (
    <Show when={shown()}>
      {(c) => {
        const session = () => sessions()?.find((s) => s.id === c().sessionId);
        const name = () => session()?.title || 'New session';
        const busy = () => isBusy(session()?.status);
        const state = () => {
          const now = c();
          if (now.phase === 'error') return now.error ?? 'Call failed';
          if (now.phase === 'connecting') return 'Connecting…';
          if (now.muted) return 'Muted';
          if (now.micSilent) return 'No sound from your mic';
          if (now.talking === 'voice') return 'Speaking';
          if (now.talking === 'you') return 'Listening';
          return busy() ? 'Working on it…' : 'Listening';
        };
        return (
          <div
            class="appear flex min-w-0 shrink items-center gap-0.5 rounded-full border border-line bg-surface py-0.5 pr-0.5 pl-1 shadow-raised"
            role="group"
            aria-label="Voice call"
          >
            <a
              class="flex min-w-0 items-center gap-2 rounded-full px-1.5 py-0.5 text-ui text-muted transition-colors hover:text-fg"
              href={paths.s(c().sessionId)()}
              title={`${state()} · open ${name()}`}
            >
              <span class="grid h-5 place-items-center">
                <Meter
                  who={c().talking}
                  still={c().phase !== 'live' || c().muted}
                  working={busy() && c().phase === 'live' && !c().talking}
                />
              </span>
              <span
                class={[
                  'hidden max-w-40 truncate @lg:inline',
                  c().phase === 'error' || c().micSilent
                    ? 'text-danger-ink'
                    : '',
                ]}
              >
                {c().phase === 'error' ? state() : name()}
              </span>
              <span class="sr-only" role="status">
                {state()}
              </span>
            </a>
            <Show when={c().phase === 'live'}>
              <Button
                square
                variant="ghost"
                size="xs"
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
              class="[&_svg]:size-3 [&_svg]:stroke-[2.25]"
              variant={c().phase === 'error' ? 'ghost' : 'danger'}
              size="xs"
              round
              title={c().phase === 'error' ? 'Close' : 'End call'}
              onClick={endCall}
            >
              <Show when={c().phase === 'error'} fallback={<HangUpIcon />}>
                <CloseIcon />
              </Show>
            </Button>
          </div>
        );
      }}
    </Show>
  );
}
