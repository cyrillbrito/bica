import { Errored, Loading, Show, createMemo } from 'solid-js';

import type { ServerInfo } from '@bica/shared/protocol';
import { request } from '../socket/socket';
import {
  SettingsCard,
  SettingsRow,
  valueClass,
} from '@bica/ui/settings-card/SettingsCard';
import { CopyButton } from '@bica/ui/copy-button/CopyButton';
import Failed from '@bica/ui/failed/Failed';
import { Badge } from '@bica/ui/badge/Badge';
import { age, timeAgo } from '@bica/ui/time/time';

const RUNS: Record<ServerInfo['runs'], string> = {
  dev: 'bun run dev',
  start: 'bun run start',
  binary: 'bica',
};

/** "3h ago", "just now", or "on Sep 3". */
function committed(date: number) {
  const a = age(date);
  if (a === 'now') return 'just now';
  return /^\d+[dhm]$/.test(a) ? `${a} ago` : `on ${a}`;
}

/**
 * Which server this page talks to: the Mac app, a browser, and the phone can
 * each reach a different one, running different code.
 */
export default function ServerCard() {
  const info = createMemo(() => request('server.info', {}), {
    name: 'serverInfo',
  });
  return (
    <Errored fallback={(error) => <Failed error={error()} />}>
      <Loading>
        <SettingsCard>
          <SettingsRow
            label="Address"
            hint={
              <Show when={Number(location.port) !== info().port}>
                The page comes from Vite, which forwards the socket to the
                server on port {info().port}.
              </Show>
            }
          >
            <span class={valueClass}>
              <span>{location.host}</span>
            </span>
          </SettingsRow>
          <SettingsRow
            label="Runs as"
            hint={
              <>
                {timeAgo(info().startedAt) === 'now'
                  ? 'Just started.'
                  : `Up ${timeAgo(info().startedAt)}.`}
                <Show when={info().launchd}>
                  {' '}
                  Keeps running after the Mac app quits.
                </Show>
              </>
            }
          >
            <span class={valueClass}>
              <span>{RUNS[info().runs]}</span>
            </span>
          </SettingsRow>
          <Show when={info().commit}>
            {(commit) => (
              <SettingsRow
                label="Commit"
                hint={
                  <>
                    Committed {committed(commit().date)}
                    <Show when={commit().dirty}>
                      , with uncommitted changes
                    </Show>
                    .
                    <Show when={info().behind}>
                      {(n) => (
                        <>
                          {' '}
                          {info().runs === 'binary' ? 'Rebuild' : 'Restart'} to
                          run the {n()} newer {n() === 1 ? 'commit' : 'commits'}
                          .
                        </>
                      )}
                    </Show>
                  </>
                }
              >
                <Show when={info().behind}>
                  {(n) => (
                    <Badge variant="caption" color="yellow">
                      {n()} behind
                    </Badge>
                  )}
                </Show>
                <span class={valueClass} title={commit().subject}>
                  <span>{commit().hash.slice(0, 7)}</span>
                  <CopyButton
                    size="xs"
                    class="-mr-1.5"
                    title="Copy commit"
                    text={() => commit().hash}
                  />
                </span>
              </SettingsRow>
            )}
          </Show>
          <SettingsRow
            label="Data folder"
            hint="Where sessions, settings, and sign-ins are saved."
          >
            <CopyButton
              size="xs"
              title="Copy path"
              text={() => info().dataDir}
            />
          </SettingsRow>
        </SettingsCard>
      </Loading>
    </Errored>
  );
}
