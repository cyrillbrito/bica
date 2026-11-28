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
        <Card title="Server">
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
                Process {info().pid},{' '}
                {timeAgo(info().startedAt) === 'now'
                  ? 'just started'
                  : `up ${timeAgo(info().startedAt)}`}
                .
                <Show when={info().launchd}>
                  {' '}
                  Started by launchd as <code>{info().launchd}</code>, so it
                  keeps running after the Mac app quits.
                </Show>
              </>
            }
          >
            <span class="font-mono text-meta">{RUNS[info().runs]}</span>
          </Setting>
          <Show when={info().commit}>
            {(commit) => (
              <Setting
                label="Code"
                hint={
                  <>
                    <span class="break-words">{commit().subject}</span>,
                    committed {committed(commit().date)}.
                    <Show when={commit().dirty}>
                      {' '}
                      With uncommitted changes.
                    </Show>
                    <Show when={info().behind}>
                      {(n) => (
                        <>
                          {' '}
                          The repo has {n()} newer{' '}
                          {n() === 1 ? 'commit' : 'commits'};{' '}
                          {info().runs === 'binary' ? 'rebuild' : 'restart'} to
                          run {n() === 1 ? 'it' : 'them'}.
                        </>
                      )}
                    </Show>
                  </>
                }
              >
                <Show when={info().behind}>
                  {(n) => <Tag tone="warn">{n()} behind</Tag>}
                </Show>
                <span class="font-mono text-meta">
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
            label="Data"
            hint={<span class="font-mono break-all">{info().dataDir}</span>}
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
