import { Errored, Loading, Show, createMemo } from 'solid-js';

import type { ServerInfo } from '@bica/shared/protocol';
import { request } from '../socket/socket';
import { Card, Setting } from '../ui/Card';
import { CopyButton } from '../ui/CopyButton';
import Failed from '../ui/Failed';
import { Tag } from '../ui/Tag';
import { age, timeAgo } from '../ui/time';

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
        <Card>
          <Setting
            label="Address"
            hint={
              <Show when={Number(location.port) !== info().port}>
                The page comes from Vite, which forwards the socket to the
                server on port {info().port}.
              </Show>
            }
          >
            <span class="font-mono text-meta">{location.host}</span>
          </Setting>
          <Setting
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
            <span class="font-mono text-meta">{RUNS[info().runs]}</span>
          </Setting>
          <Show when={info().commit}>
            {(commit) => (
              <Setting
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
                  {(n) => <Tag tone="warn">{n()} behind</Tag>}
                </Show>
                <span class="font-mono text-meta" title={commit().subject}>
                  {commit().hash.slice(0, 7)}
                </span>
                <CopyButton
                  size="sm"
                  title="Copy commit"
                  text={() => commit().hash}
                />
              </Setting>
            )}
          </Show>
          <Setting
            label="Data folder"
            hint="Where sessions, settings, and sign-ins are saved."
          >
            <CopyButton
              size="sm"
              title="Copy path"
              text={() => info().dataDir}
            />
          </Setting>
        </Card>
      </Loading>
    </Errored>
  );
}
