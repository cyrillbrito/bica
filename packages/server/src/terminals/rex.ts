import { existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Bica's client of Rex, the terminal multiplexer that runs every terminal
 * (docs/terminals.md). One control connection carries calls and events and
 * comes back by itself while Rex runs; each shown terminal gets a data
 * connection of its own. Rex documents both at `GET /llms.txt` on its socket.
 */

const API_REVISION = 31;
const HELLO = JSON.stringify({
  type: 'hello',
  api_revision: API_REVISION,
  client: { kind: 'other', name: 'Bica' },
});
const RETRY_MS = 3000;
const CALL_TIMEOUT_MS = 15_000;

export const REX_MISSING =
  "Rex isn't running. Terminals run in Rex: open the Rex app, and Bica finds it within seconds.";

/** Rex's local socket: the one `REX_SERVER` names, else the personal server's. */
export function rexSocket() {
  const server = process.env.REX_SERVER;
  if (server?.startsWith('unix://'))
    return decodeURIComponent(new URL(server).pathname);
  if (server?.startsWith('/')) return server;
  if (process.platform === 'darwin')
    return join(homedir(), 'Library/Application Support/rex/server.sock');
  // Rex's Linux layout: $XDG_RUNTIME_DIR/rex, or its state folder without one.
  const runtime =
    process.env.REX_RUNTIME_DIR ??
    (process.env.XDG_RUNTIME_DIR
      ? join(process.env.XDG_RUNTIME_DIR, 'rex')
      : join(homedir(), '.local/state/rex/run'));
  return join(runtime, 'server.sock');
}

// Bun's `ws+unix://` URLs can't hold a space, and the app's socket sits in
// "Application Support", so a link in a private folder stands in for it.
let link: string | undefined;
function url(path: string) {
  const socket = rexSocket();
  let at = socket;
  if (/[^\w./-]/.test(socket)) {
    if (!link) {
      const dir = mkdtempSync(join(tmpdir(), 'bica-rex-'));
      link = join(dir, 'rex.sock');
      symlinkSync(socket, link);
      process.once('exit', () => rmSync(dir, { recursive: true, force: true }));
    }
    at = link;
  }
  return `ws+unix://${at}:${path}`;
}

/** An event, unwrapped: a session's events carry their session. */
export interface RexEvent {
  type: string;
  payload: Record<string, any>;
  session?: string;
}

let control: WebSocket | null = null;
let connecting = false;
let next = 0;
const pending = new Map<
  string,
  { resolve: (v: any) => void; reject: (e: Error) => void }
>();
const eventListeners = new Set<(event: RexEvent) => void>();
const stateListeners = new Set<(up: boolean) => void>();

export function rexUp() {
  return control !== null;
}

/** Calls `listener` with each event while connected. */
export function onRexEvent(listener: (event: RexEvent) => void) {
  eventListeners.add(listener);
  return () => void eventListeners.delete(listener);
}

/** Calls `listener` each time Rex comes or goes. */
export function onRexState(listener: (up: boolean) => void) {
  stateListeners.add(listener);
  return () => void stateListeners.delete(listener);
}

/** Connects to Rex, and again whenever it comes back. */
export function startRex() {
  if (connecting || control) return;
  connecting = true;
  if (!existsSync(rexSocket())) return retry();
  let socket: WebSocket;
  try {
    socket = new WebSocket(url('/api/control'), ['rex.control.v1']);
  } catch {
    return retry();
  }
  let welcomed = false;
  socket.onopen = () => socket.send(HELLO);
  socket.onmessage = (message) => {
    const m = JSON.parse(String(message.data));
    if (m.type === 'welcome') {
      welcomed = true;
      connecting = false;
      control = socket;
      for (const listener of stateListeners) listener(true);
    } else if (m.type === 'response') {
      const call = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) call?.reject(new Error(`Rex: ${m.error.message}`));
      else call?.resolve(m.payload ?? {});
    } else if (m.type === 'event') {
      const outer = m.payload;
      const event: RexEvent =
        outer.type === 'session_event'
          ? {
              type: outer.payload.event.type,
              payload: outer.payload.event.payload ?? {},
              session: outer.payload.session_id,
            }
          : { type: outer.type, payload: outer.payload ?? {} };
      for (const listener of eventListeners) listener(event);
    }
  };
  socket.onclose = () => {
    if (control === socket) {
      control = null;
      for (const call of pending.values()) call.reject(new Error(REX_MISSING));
      pending.clear();
      for (const listener of stateListeners) listener(false);
    }
    if (!welcomed) connecting = false;
    retry();
  };
}

function retry() {
  connecting = false;
  setTimeout(startRex, RETRY_MS).unref();
}

/** Calls a Rex method; fails at once when Rex isn't running. */
export function rexCall<T = any>(
  method: string,
  payload?: Record<string, unknown>,
): Promise<T> {
  const socket = control;
  if (!socket) return Promise.reject(new Error(REX_MISSING));
  const id = String(++next);
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Rex didn't answer ${method}`));
    }, CALL_TIMEOUT_MS);
    pending.set(id, {
      resolve: (v) => (clearTimeout(timer), resolve(v)),
      reject: (e) => (clearTimeout(timer), reject(e)),
    });
    socket.send(JSON.stringify({ type: 'request', id, method, payload }));
  });
}

// How long closing waits for the programs to exit.
export const CLOSE_MS = 2000;

/**
 * Closes a block. Rex takes it out of the session at once but answers only
 * when its shell has exited, and on macOS one can hang for good. It gets a
 * connection of its own, since Rex runs a connection's closes and opens in
 * order: one that hangs would keep every workspace from opening terminals.
 */
export function closeBlock(session: string, block: string) {
  return new Promise<void>((resolve) => {
    const socket = new WebSocket(url('/api/control'), ['rex.control.v1']);
    const timer = setTimeout(() => socket.close(), CLOSE_MS);
    const send = (id: string, method: string, payload: object) =>
      socket.send(JSON.stringify({ type: 'request', id, method, payload }));
    socket.onopen = () => socket.send(HELLO);
    socket.onmessage = (message) => {
      const m = JSON.parse(String(message.data));
      if (m.type === 'welcome')
        send('attach', 'session.attach', { session_id: session });
      else if (m.id === 'attach')
        send('close', 'block.close', { session_id: session, block_id: block });
      else if (m.id === 'close') socket.close();
    };
    socket.onclose = () => (clearTimeout(timer), resolve());
  });
}

/** Calls a method of a terminal block, such as `write` or `format`. */
export function terminalCall<T = any>(
  session: string,
  block: string,
  method: string,
  args: Record<string, unknown> = {},
) {
  return rexCall<T>(`com.superlogical.terminal.${method}`, {
    session_id: session,
    block_id: block,
    args,
  });
}

/** A Rex message inside the terminal stream: resize, theme, child_exited. */
type StreamMessage = { type: string } & Record<string, unknown>;

export interface StreamHandlers {
  // Once Rex's snapshot has gone by: from here on, the stream is plain output.
  start: () => void;
  text: (text: string) => void;
  message: (message: StreamMessage) => void;
  // closed: the block closed, so the stream won't come back.
  end: (closed: boolean) => void;
}

const APC = '\x1b_rex1;';
const ST = '\x1b\\';

/**
 * Streams a terminal's output. Rex starts it with a binary Ghostty snapshot
 * that ghostty-web can't read, so everything up to the first Rex message,
 * the resize that follows the snapshot, is skipped: the caller draws the
 * screen from `format` instead. Rex messages are taken out of the text.
 */
export async function openStream(
  session: string,
  block: string,
  on: StreamHandlers,
) {
  const { ticket } = await rexCall<{ ticket: string }>('data.connect', {
    session_id: session,
    block_id: block,
    data_ref_id: 'terminal',
    subprotocol: 'rex.data.terminal.v1',
  });
  const ws = new WebSocket(url('/api/data'), ['rex.data.terminal.v1']);
  ws.binaryType = 'arraybuffer';
  let marker: Buffer | null = null;
  let nonce = '';
  let head: Buffer | null = Buffer.alloc(0);
  let carry = '';
  const decoder = new TextDecoder();
  let ended = false;

  const live = (s: string) => {
    s = carry + s;
    carry = '';
    let out = '';
    let i = 0;
    for (;;) {
      const j = s.indexOf(APC, i);
      if (j === -1) {
        // A Rex message may begin in the last few characters.
        let k = s.length;
        for (let n = Math.min(APC.length - 1, s.length - i); n > 0; n--)
          if (APC.startsWith(s.slice(s.length - n))) {
            k = s.length - n;
            break;
          }
        out += s.slice(i, k);
        carry = s.slice(k);
        break;
      }
      const end = s.indexOf(ST, j);
      if (end === -1) {
        out += s.slice(i, j);
        carry = s.slice(j);
        // Not a message after all: let it through.
        if (carry.length > 65_536) {
          out += carry;
          carry = '';
        }
        break;
      }
      out += s.slice(i, j);
      const body = s.slice(j + APC.length, end);
      const semi = body.indexOf(';');
      if (body.slice(0, semi) === nonce) {
        if (out) on.text(out);
        out = '';
        try {
          on.message(JSON.parse(body.slice(semi + 1)));
        } catch {}
      } else out += s.slice(j, end + ST.length);
      i = end + ST.length;
    }
    if (out) on.text(out);
  };

  ws.onopen = () =>
    ws.send(new Uint8Array([0x01, ...Buffer.from(ticket, 'base64url')]));
  ws.onmessage = (message) => {
    const bytes = Buffer.from(message.data as ArrayBuffer);
    if (!marker) {
      if (bytes[0] !== 0x81) return ws.close();
      nonce = bytes.readBigUInt64LE(24).toString();
      marker = Buffer.from(`${APC}${nonce};`);
      return;
    }
    if (!head) return live(decoder.decode(bytes, { stream: true }));
    head = Buffer.concat([head, bytes]);
    const at = head.indexOf(marker);
    if (at === -1) {
      head = head.subarray(Math.max(0, head.length - marker.length));
      return;
    }
    const end = head.indexOf(ST, at);
    if (end === -1) {
      head = head.subarray(at);
      return;
    }
    const rest = head.subarray(at);
    head = null;
    on.start();
    live(decoder.decode(rest, { stream: true }));
  };
  ws.onclose = (event) => {
    if (ended) return;
    ended = true;
    on.end(event.code === 4000);
  };
  return {
    close() {
      ended = true;
      ws.close(1000);
    },
  };
}

/** Where the `rex` CLI is, for agents' bash; null when it's on PATH already or missing. */
export function rexBinDir() {
  if (Bun.which('rex')) return null;
  const dirs = [
    process.env.REX_BIN_DIR,
    '/Applications/Rex.app/Contents/Helpers/Rex Server.rex/Contents/MacOS',
    join(
      homedir(),
      'Applications/Rex.app/Contents/Helpers/Rex Server.rex/Contents/MacOS',
    ),
  ];
  return dirs.find((d) => d && existsSync(join(d, 'rex'))) ?? null;
}
