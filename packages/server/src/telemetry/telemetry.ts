// Usage data and Bica's own errors, sent to PostHog (docs/telemetry.md).
// The rest of the server calls `track` and `captureError`, which do nothing
// while telemetry is off and never throw.
import { arch, platform } from 'node:os';
import { PostHog } from 'posthog-node';

import type { TelemetryConfig, TelemetryOff } from '@bica/shared/protocol';
import { DEFAULT_POSTHOG_HOST } from '@bica/shared/telemetry';
import { live } from '../live';
import { buildRelease, buildRuns } from '../server-info';
import { settings } from '../settings';
import { jsonFile } from '../storage';
import type { ErrorProperties, Events } from './events';
import { scrubDeep, scrubError } from './scrub';

// Read once. The `bica` binary has both built in (cli/build.ts), so
// forks and dev runs only report where their own environment says.
const KEY = process.env.BICA_POSTHOG_KEY || '';
/** Where events go: PostHog's EU cloud unless set. */
export const HOST = new URL(
  process.env.BICA_POSTHOG_HOST || DEFAULT_POSTHOG_HOST,
).origin;

// What only a restart changes: the key and the environment.
const fixedOff: TelemetryOff | null = !KEY
  ? 'no-key'
  : said(process.env.DO_NOT_TRACK)
    ? 'DO_NOT_TRACK'
    : process.env.BICA_TELEMETRY !== undefined &&
        !said(process.env.BICA_TELEMETRY)
      ? 'BICA_TELEMETRY'
      : null;

/** Whether a yes/no environment variable says yes, the way DO_NOT_TRACK=1 does. */
function said(value: string | undefined) {
  return !!value && !/^(0|false|no|off)$/i.test(value.trim());
}

function off(): TelemetryOff | null {
  if (fixedOff) return fixedOff;
  try {
    return settings().telemetry ? null : 'setting';
  } catch {
    // An unreadable settings.json sends nothing.
    return 'setting';
  }
}

export function telemetryOn() {
  return !off();
}

/** Telemetry has been on at least since then, if it's on now. */
export let onSince = Date.now();

// One random id per data folder: the PostHog person for this install.
const file = jsonFile<{ installId?: string; noticeShown?: boolean }>(
  'telemetry.json',
  { initial: () => ({}) },
);
let id: string | undefined;

/** The install id, made and saved on first use. */
function installId() {
  id ??= file.read().installId;
  if (id) return id;
  const made = (id = crypto.randomUUID());
  void file
    .update((draft) => void (draft.installId ??= made))
    .catch((error) => console.error('[telemetry]', error));
  return made;
}

// The commit this Bica runs, known once startTelemetry has read it.
let release: string | null = null;

function superProperties() {
  return {
    app: 'bica',
    install_kind: buildRuns(),
    release,
    os: platform(),
    arch: arch(),
  };
}

let client: PostHog | undefined;

function posthog() {
  return (client ??= new PostHog(KEY, {
    host: HOST,
    // Its own handlers would send errors unscrubbed, and wait 30 seconds on
    // a crash; startTelemetry installs Bica's.
    enableExceptionAutocapture: false,
    fetchRetryCount: 1,
    // Events wait a few seconds before they go: off drops those too, by
    // answering as PostHog does once it took them.
    fetch: async (url, options) =>
      off() ? Response.json({ results: {} }) : fetch(url, options),
    beforeSend: (event) => ({
      ...event,
      properties: scrubDeep(event.properties),
    }),
  }));
}

/** Sends an event from the catalog in events.ts. */
export function track<E extends keyof Events>(event: E, properties: Events[E]) {
  try {
    if (off()) return;
    posthog().capture({
      distinctId: installId(),
      event,
      properties: { ...superProperties(), ...properties },
    });
  } catch (error) {
    console.error('[telemetry]', error);
  }
}

/**
 * Sends one of Bica's own errors, a bug in its code, scrubbed. A tool's,
 * git's, or a provider's failure is not one: `tool_use` counts those.
 */
export function captureError(error: unknown, properties: ErrorProperties) {
  try {
    if (off()) return;
    posthog().captureException(scrubError(error), {
      distinctId: installId(),
      properties: { ...superProperties(), ...properties },
    });
  } catch (error) {
    console.error('[telemetry]', error);
  }
}

/**
 * Whether a failure is a bug in Bica rather than the user's or the world's:
 * a TypeError, ReferenceError, or RangeError from Bica's own code. System
 * errors (a missing file, a refused connection) carry a `code` and aren't.
 */
export function isBug(error: unknown) {
  return (
    (error instanceof TypeError ||
      error instanceof ReferenceError ||
      error instanceof RangeError) &&
    !('code' in error)
  );
}

/** Sends what's queued, waiting at most `ms`, so quitting never hangs on it. */
export async function shutdownTelemetry(ms = 1000) {
  if (!client) return;
  await Promise.race([client.shutdown(ms).catch(() => {}), Bun.sleep(ms)]);
}

/**
 * Reports crashes, and sends `server_start` once the commit is read.
 * serve.ts calls it once its port is taken and it knows which build it runs.
 */
export function startTelemetry() {
  // Off for good: the process dies exactly as it would without Bica.
  if (fixedOff) return;
  let dying = false;
  // With a listener, the runtime no longer exits on its own, so this
  // prints and exits 1 the way it would, after a short flush.
  const crash = (source: ErrorProperties['source']) => (error: unknown) => {
    console.error(error);
    if (dying) return;
    dying = true;
    captureError(error, { source });
    void shutdownTelemetry().finally(() => process.exit(1));
  };
  process.on('uncaughtException', crash('uncaught_exception'));
  process.on('unhandledRejection', crash('unhandled_rejection'));
  void buildRelease().then((read) => {
    release = read;
    track('server_start', {});
  });
}

/**
 * Whether the first-run notice is still to show: telemetry is on, and the
 * app hasn't shown it on this data folder. The CLI prints it too, but only
 * the app marks it seen, since the Mac app's server has no terminal.
 */
export function noticeDue() {
  try {
    return !off() && !file.read().noticeShown;
  } catch (error) {
    console.error('[telemetry]', error);
    return false;
  }
}

/** After the app showed the first-run notice. */
export async function noticeSeen() {
  await file.update((draft) => void (draft.noticeShown = true));
  await feed.refresh();
}

async function config(): Promise<TelemetryConfig> {
  const release = await buildRelease();
  const why = off();
  if (why) return { off: why };
  return {
    off: null,
    key: KEY,
    installId: installId(),
    replays: settings().replays,
    notice: noticeDue(),
    runs: buildRuns(),
    release,
  };
}

const feed = live(config);

export const watchTelemetry = feed.watch;

/** After the telemetry or replays setting changes. */
export function refreshTelemetry() {
  onSince = Date.now();
  return feed.refresh();
}
