import { serveArtifact } from './artifacts/artifacts';
import { serveFont, serveKit } from './artifacts/kit';
import { installBundledSkills } from './agents/skills';
import { serveBlob } from './git/blob';
import { serveDownload } from './files/download';
import { installAgents } from './agents/extensions';
import { archiveIfAsked, reportRunEnd } from './orchestration/notes';
import { onArchive } from './sessions/meta';
import { onRunEnd } from './sessions/runs';
import { listSessions } from './sessions/store';
import { startWorktreeCleanup } from './projects/cleanup';
import { emptyTrash } from './projects/trash';
import { serveAttachment } from './sessions/attachments';
import { startHousekeeping } from './sessions/housekeeping';
import { archiveIfQuiet, startSchedules } from './schedules/schedules';
import { startDreams } from './dreams/dreams';
import { closeTerminalsLedBy, startTerminals } from './terminals/terminals';
import { upgrade, websocket } from './socket';
import { closeMcp } from './mcp/manager';
import { serveHealth, setServerInfo, type BuildInfo } from './server-info';
import { startHeartbeat } from './telemetry/heartbeat';
import { relay } from './telemetry/relay';
import { watchRunTelemetry } from './telemetry/runs';
import {
  RELAY,
  shutdownTelemetry,
  startTelemetry,
} from './telemetry/telemetry';

// There is no login (docs/running.md), and a page on any website can point its
// own name at 127.0.0.1 (DNS rebinding): the browser then treats Bica as that
// site, so the socket's Origin check passes. The `Host` header still says the
// site's name. Only the routes a page could use get the check: a download's
// token and an attachment's hash can't be guessed.
const KNOWN_HOST =
  /^(localhost|[\d.]+|\[[\da-f:.]+\]|[\w.-]+\.ts\.net)(:\d+)?$/i;

function knownHost(req: Request) {
  return KNOWN_HOST.test(req.headers.get('host') ?? '');
}

function forbidden() {
  return new Response('Forbidden', { status: 403 });
}

/**
 * Bica's HTTP server: the socket, the files it hands out links to, and the
 * telemetry relay.
 * `fallback` answers every other URL with the built app in production; in
 * dev, Vite serves the app and forwards the rest here, and anything else is
 * a 404. GET routes answer HEAD too, and other methods get a 404, except
 * at the relay, which forwards any method. Bica's background work starts
 * only once the port is taken, so a port in use fails before any run
 * resumes. `build` is absent in dev.
 */
export function serve(
  port: number,
  fallback?: (req: Request) => Response | Promise<Response>,
  build?: BuildInfo,
) {
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port,
    routes: {
      '/ws': (req, server) =>
        knownHost(req) ? upgrade(req, server) : forbidden(),
      '/health': { GET: serveHealth },
      '/download/:token/*': { GET: serveDownload },
      '/blob/:hash': {
        GET: (req) => (knownHost(req) ? serveBlob(req) : forbidden()),
      },
      '/attachment/:name': { GET: serveAttachment },
      // Pages read the data folder, so they get the check; the kit is public.
      '/artifact-page/:name': {
        GET: (req) => (knownHost(req) ? serveArtifact(req) : forbidden()),
      },
      '/artifact-kit/kit.js': { GET: serveKit },
      '/artifact-kit/fonts/:file': { GET: serveFont },
      [`${RELAY}/*`]: (req) => (knownHost(req) ? relay(req) : forbidden()),
    },
    fetch: fallback,
    websocket,
  });
  setServerInfo(port, build);
  startTelemetry();
  startHeartbeat();
  // Before the harness opens: it finds the agents' extensions by name.
  installAgents();
  // Telemetry sends what it holds, waiting a second at most.
  const quit = () =>
    void Promise.all([closeMcp(), shutdownTelemetry()]).finally(() =>
      process.exit(0),
    );
  process.once('SIGTERM', quit);
  process.once('SIGINT', quit);
  void installBundledSkills().catch((error) =>
    console.error('[skills]', error),
  );
  startHousekeeping();
  startWorktreeCleanup();
  void emptyTrash();
  startSchedules();
  startDreams();
  startTerminals();
  // One after the other: a quiet scheduled run is archived before its parent
  // would hear of it, and one its parent archived reports before it goes.
  onRunEnd(async (end) => {
    await archiveIfQuiet(end);
    await reportRunEnd(end);
    await archiveIfAsked(end.id);
  });
  onArchive(closeTerminalsLedBy);
  // Opens the harness, which resumes runs a restart left unfinished.
  void listSessions().catch((error) => console.error('[sessions]', error));
  void watchRunTelemetry().catch((error) =>
    console.error('[telemetry]', error),
  );
  return server;
}
