import { homedir } from 'node:os';
import type { Op } from '@earendil-works/chord/delta';

import type {
  TerminalInfo,
  TerminalList,
  TerminalOutput,
  WorkspaceRef,
} from '@bica/shared/protocol';
import { getProject, listProjects } from '../projects/projects';
import { jsonFile } from '../storage';
import { track } from '../telemetry/telemetry';
import {
  CLOSE_MS,
  REX_MISSING,
  closeBlock,
  onRexEvent,
  onRexState,
  openStream,
  rexCall,
  rexUp,
  startRex,
  terminalCall,
} from './rex';

/**
 * Terminals are Rex's: its server runs the shells, so they outlive a Bica
 * restart. Each workspace has a Rex session, labelled with its path, and
 * every terminal block in it is one of the workspace's terminals, however
 * it was opened: by Bica, by the `rex` CLI, or in the Rex app. Bica follows
 * Rex's events, streams each terminal's output to the browser, and keeps
 * only its own facts about a terminal, such as its parent, by block id.
 */

// Output kept per terminal; past MAX it drops back to KEEP, at a line start.
const MAX = 1_000_000;
const KEEP = 500_000;
// Batch output so a chatty process doesn't send a message per chunk.
const FLUSH_MS = 16;
const SHELL_FLAVOR = 'com.superlogical.terminal.shell';
const TERMINAL_CREATOR = 'com.superlogical.terminal';
// The largest part of a reply Rex sends at once.
const PART = 983_040;

interface Sink {
  snapshot: (value: TerminalOutput | null) => void;
  changes: (ops: readonly Op[]) => void;
}

/** What Bica knows of a terminal that Rex doesn't, by block id. */
interface Facts {
  // The Rex session it was in, to forget it once the session is gone.
  session: string;
  // The command Bica typed first, again on restart.
  command: string | null;
  startedBy: string | null;
  parent: string | null;
}

const facts = jsonFile<Record<string, Facts>>('terminals.json', {
  initial: () => ({}),
});

interface Terminal {
  id: string;
  block: string;
  session: string;
  cwd: string;
  label: string;
  status: 'running' | 'exited';
  exitCode: number | null;
  busy: boolean | null;
  ports: number[];
  stream: { close(): void } | null;
  // False until the first screen is drawn from Rex.
  ready: boolean;
  // Bumped when the screen is drawn again from Rex: the browser clears it.
  run: number;
  // Characters dropped from the front of output so far.
  start: number;
  output: string;
  pending: string;
  timer: ReturnType<typeof setTimeout> | null;
  sinks: Set<Sink>;
  // Settles when the shell exits or the block closes.
  exited: PromiseWithResolvers<void>;
  // Waiters for new output (agent reads).
  wake: Set<() => void>;
  // Commands finished so far, however they ended: waits compare it.
  finished: number;
  // Notes for the running command's end. Stopping it on purpose drops them.
  done: Set<(end: CommandEnd) => void>;
}

/** How a command ended: by itself, or with its shell (and its exit code). */
export type CommandEnd =
  | { shell: false }
  | { shell: true; code: number | null };

const terminals = new Map<string, Terminal>();
const byBlock = new Map<string, Terminal>();
// Sinks for a terminal not (or no longer) known: Rex restarting, or a tab
// that subscribed before Bica found the terminal after its own restart.
const waiting = new Map<string, Set<Sink>>();
const listeners = new Set<(list: TerminalList) => void>();

// Every Rex session by label, and the ones that are workspaces, by path.
const labels = new Map<string, string>();
const attached = new Map<string, string>();
// Workspace paths and their projects, as of the last remap.
let workspaces = new Map<string, string>();

/** A Rex session's label for a workspace: its path, with ~ for home. */
function sessionLabel(cwd: string) {
  const home = homedir();
  return cwd.startsWith(`${home}/`) ? `~${cwd.slice(home.length)}` : cwd;
}

function labelPath(label: string) {
  return label.startsWith('~/') ? homedir() + label.slice(1) : label;
}

function info(t: Terminal): TerminalInfo {
  const f = facts.read()[t.block];
  return {
    id: t.id,
    projectId: workspaces.get(t.cwd) ?? '',
    cwd: t.cwd,
    title: t.label,
    command: f?.command ?? null,
    status: t.status,
    exitCode: t.exitCode,
    busy: t.busy,
    ports: t.ports,
    startedBy: f?.startedBy ?? null,
    parent: f?.parent ?? null,
    createdAt: createdAt(t.block),
  };
}

// Block ids are UUIDv7: their first 48 bits are when they were made.
function createdAt(block: string) {
  const hex = block.replace(/^block:/, '').replaceAll('-', '');
  return parseInt(hex.slice(0, 12), 16) || 0;
}

function list() {
  return [...terminals.values()]
    .filter((t) => workspaces.has(t.cwd))
    .map(info)
    .sort((a, b) => a.createdAt - b.createdAt);
}

function announce() {
  const value = { rex: rexUp(), terminals: list() };
  for (const listener of listeners) listener(value);
}

export async function watchTerminals(listener: (list: TerminalList) => void) {
  listeners.add(listener);
  listener({ rex: rexUp(), terminals: list() });
  void remap();
  return () => void listeners.delete(listener);
}

export async function watchTerminal(id: string, sink: Sink) {
  const t = terminals.get(id);
  if (!t) {
    sink.snapshot(null);
    let set = waiting.get(id);
    if (!set) waiting.set(id, (set = new Set()));
    set.add(sink);
    return () => {
      set.delete(sink);
      terminals.get(id)?.sinks.delete(sink);
    };
  }
  sink.snapshot(view(t));
  t.sinks.add(sink);
  return () => {
    t.sinks.delete(sink);
    waiting.get(id)?.delete(sink);
  };
}

function view(t: Terminal): TerminalOutput {
  return { run: t.run, start: t.start, output: t.output };
}

function flush(t: Terminal) {
  if (t.timer) clearTimeout(t.timer);
  t.timer = null;
  const chunk = t.pending;
  if (!chunk) return;
  t.pending = '';
  t.output += chunk;
  if (t.output.length > MAX) {
    cut(t);
    for (const sink of t.sinks) sink.snapshot(view(t));
  } else {
    const ops: Op[] = [['a', ['output'], chunk]];
    for (const sink of t.sinks) sink.changes(ops);
  }
  for (const wake of t.wake) wake();
}

function cut(t: Terminal) {
  if (t.output.length <= MAX) return;
  const at = t.output.indexOf('\n', t.output.length - KEEP);
  const keep = at === -1 ? t.output.length - KEEP : at + 1;
  t.start += keep;
  t.output = t.output.slice(keep);
}

function push(t: Terminal, text: string) {
  t.pending += text;
  t.timer ??= setTimeout(() => flush(t), FLUSH_MS);
}

/** The screen and scrollback as escape sequences, read in parts. */
async function screen(t: Terminal) {
  type Part = { content: string; id?: number; eof?: boolean };
  const first = await terminalCall<Part>(t.session, t.block, 'format', {
    format: 'vt',
    extra_cursor: true,
    extra_modes: true,
    extra_style: true,
    max_bytes: PART,
  });
  let out = first.content;
  let offset = Buffer.byteLength(out);
  let eof = first.eof ?? first.id === undefined;
  while (!eof && first.id !== undefined) {
    const part = await terminalCall<{ data: string; eof: boolean }>(
      t.session,
      t.block,
      'blob_read',
      { id: first.id, offset, max_bytes: PART },
    );
    out += part.data;
    offset += Buffer.byteLength(part.data);
    eof = part.eof || !part.data;
  }
  return out;
}

/**
 * Follows a terminal's output. The screen so far comes from `format`,
 * asked for once the stream is past Rex's snapshot, and output that came
 * meanwhile follows it. That output may be on the screen already, so a
 * line printed in that moment can show twice: a smaller fault than losing
 * one, which could cut an escape sequence in half.
 */
async function follow(t: Terminal) {
  let early = '';
  try {
    t.stream = await openStream(t.session, t.block, {
      start: () =>
        void screen(t).then(
          (drawn) => {
            if (byBlock.get(t.block) !== t) return;
            t.run++;
            t.start = 0;
            t.output = drawn + early;
            cut(t);
            early = '';
            t.ready = true;
            for (const sink of t.sinks) sink.snapshot(view(t));
            for (const wake of t.wake) wake();
          },
          () => {},
        ),
      text: (text) => {
        if (t.ready) push(t, text);
        else early += text;
      },
      message: () => {},
      end: (closed) => {
        t.stream = null;
        t.ready = false;
        if (closed || byBlock.get(t.block) !== t || !rexUp()) return;
        setTimeout(() => {
          if (byBlock.get(t.block) === t && !t.stream) void follow(t);
        }, 1000).unref();
      },
    });
  } catch {
    // Gone already, or Rex went away: its events say which.
  }
}

const SHELLS = new Set([
  'zsh',
  'bash',
  'sh',
  'fish',
  'dash',
  'ksh',
  'tcsh',
  'csh',
  'nu',
  'xonsh',
  'elvish',
  'pwsh',
]);

type Proc = { name: string } | null | undefined;

/**
 * Whether a command runs: the foreground process is something other than
 * the shell. On macOS a login shell runs under `login`, which doesn't count,
 * nor does Rex's own process, there for a moment before the shell.
 * Rex looks about once a second, so a command shorter than that may never
 * show as running.
 */
function busyOf(foreground: Proc, ancestors: Proc[] | undefined) {
  if (!foreground) return null;
  const chain = [foreground, ...(ancestors ?? [])];
  if (['login', 'rex'].includes(chain.at(-1)?.name ?? '')) chain.pop();
  if (!chain.length) return null;
  return !(chain.length === 1 && SHELLS.has(foreground.name.replace(/^-/, '')));
}

function setBusy(t: Terminal, busy: boolean | null) {
  if (t.status === 'exited' || busy === t.busy) return;
  const ended = t.busy === true && busy === false;
  t.busy = busy;
  if (ended) finish(t, { shell: false });
  announce();
}

function finish(t: Terminal, end: CommandEnd) {
  t.finished++;
  for (const done of t.done) done(end);
  t.done.clear();
  for (const wake of t.wake) wake();
}

function shortId(block: string) {
  const short = block.slice(-8);
  const other = terminals.get(short);
  return other && other.block !== block ? block.replace(/^block:/, '') : short;
}

function add(session: string, cwd: string, block: string, label: string) {
  const id = shortId(block);
  const t: Terminal = {
    id,
    block,
    session,
    cwd,
    label,
    status: 'running',
    exitCode: null,
    busy: null,
    ports: [],
    stream: null,
    ready: false,
    run: 0,
    start: 0,
    output: '',
    pending: '',
    timer: null,
    sinks: waiting.get(id) ?? new Set(),
    exited: Promise.withResolvers(),
    wake: new Set(),
    finished: 0,
    done: new Set(),
  };
  waiting.delete(id);
  terminals.set(id, t);
  byBlock.set(block, t);
  for (const sink of t.sinks) sink.snapshot(view(t));
  void terminalCall(session, block, 'process').then(
    (p) => {
      if (p.last_exit) {
        t.status = 'exited';
        t.exitCode = p.last_exit.exit_code;
      } else t.busy = busyOf(p.foreground, p.ancestors);
      announce();
    },
    () => {},
  );
  void terminalCall(session, block, 'ports').then(
    (p) => setPorts(t, p.ports),
    () => {},
  );
  void follow(t);
  return t;
}

function setPorts(t: Terminal, ports: { port: number }[] | undefined) {
  const next = [...new Set((ports ?? []).map((p) => p.port))].sort(
    (a, b) => a - b,
  );
  if (next.join() === t.ports.join()) return;
  t.ports = next;
  announce();
}

/** Forgets a terminal whose block closed, or whose Rex went away. */
function drop(t: Terminal) {
  if (terminals.get(t.id) !== t) return;
  terminals.delete(t.id);
  byBlock.delete(t.block);
  t.stream?.close();
  if (t.timer) clearTimeout(t.timer);
  t.status = 'exited';
  t.exited.resolve();
  for (const wake of t.wake) wake();
  for (const sink of t.sinks) sink.snapshot(null);
  waiting.set(t.id, t.sinks);
}

// One sync per session at a time; an event during one asks for another.
const syncs = new Map<string, Promise<void>>();
const again = new Set<string>();
// Sessions whose blocks Bica has read since it last connected.
const synced = new Set<string>();

/** Brings a session's terminals in line with its blocks in Rex. */
function sync(session: string): Promise<void> {
  const running = syncs.get(session);
  if (running) {
    again.add(session);
    return running;
  }
  const run = (async () => {
    do {
      again.delete(session);
      const cwd = attached.get(session);
      if (!cwd) return;
      const { blocks } = await rexCall<{
        blocks: { block_id: string; label: string; creator_name?: string }[];
      }>('session.list_blocks', { session_id: session });
      if (attached.get(session) !== cwd) return;
      const seen = new Set<string>();
      for (const b of blocks ?? []) {
        if (b.creator_name !== TERMINAL_CREATOR) continue;
        seen.add(b.block_id);
        const t = byBlock.get(b.block_id);
        if (!t) add(session, cwd, b.block_id, b.label);
        else t.label = b.label;
      }
      for (const t of terminals.values())
        if (t.session === session && !seen.has(t.block)) drop(t);
      synced.add(session);
      announce();
    } while (again.has(session));
  })()
    .catch(() => {})
    .finally(() => syncs.delete(session));
  syncs.set(session, run);
  return run;
}

async function attach(session: string, cwd: string) {
  attached.set(session, cwd);
  await rexCall('session.attach', { session_id: session });
  await sync(session);
}

function unattach(session: string) {
  attached.delete(session);
  for (const t of terminals.values()) if (t.session === session) drop(t);
  void rexCall('session.detach', { session_id: session }).catch(() => {});
}

let remapping: Promise<void> | null = null;

/** Follows the Rex sessions labelled with a workspace's path, and no others. */
function remap() {
  return (remapping ??= (async () => {
    try {
      const projects = await listProjects();
      workspaces = new Map(
        projects.flatMap((p) => p.workspaces.map((w) => [w.path, p.id])),
      );
      if (!rexUp()) return;
      const work: Promise<void>[] = [];
      for (const [session, label] of labels) {
        const path = labelPath(label);
        const mine = workspaces.has(path);
        const now = attached.get(session);
        if (now && (!mine || now !== path)) unattach(session);
        if (mine && attached.get(session) !== path)
          work.push(attach(session, path).catch(() => {}));
      }
      for (const session of attached.keys())
        if (!labels.has(session)) unattach(session);
      await Promise.all(work);
      announce();
    } catch (error) {
      console.error('[terminals]', error);
    } finally {
      remapping = null;
    }
  })());
}

async function connected() {
  try {
    const { sessions } = await rexCall<{
      sessions: { session_id: string; label: string }[];
    }>('session.attach_all', { event_scope: 'session' });
    labels.clear();
    for (const s of sessions ?? []) labels.set(s.session_id, s.label);
    await remap();
    // Facts of blocks that closed while Bica wasn't looking.
    await facts.update((d) => {
      for (const [block, f] of Object.entries(d))
        if (
          !labels.has(f.session) ||
          (synced.has(f.session) && !byBlock.has(block))
        )
          delete d[block];
    });
  } catch (error) {
    console.error('[terminals]', error);
  }
}

function lost() {
  for (const t of terminals.values()) {
    // Not a command ending: no note says so.
    t.done.clear();
    drop(t);
  }
  labels.clear();
  attached.clear();
  synced.clear();
  announce();
}

function onEvent(e: { type: string; payload: any; session?: string }) {
  const session = e.session ?? e.payload.session_id;
  switch (e.type) {
    case 'session_created':
      labels.set(e.payload.session.session_id, e.payload.session.label);
      void remap();
      return;
    case 'session_label_changed':
      labels.set(session, e.payload.label);
      void remap();
      return;
    case 'session_destroyed':
      labels.delete(session);
      if (attached.has(session)) unattach(session);
      announce();
      return;
    case 'block_closed': {
      const t = byBlock.get(e.payload.block_id);
      if (t) {
        finish(t, { shell: true, code: t.exitCode });
        drop(t);
        void facts.update((d) => {
          delete d[t.block];
        });
        announce();
      }
      return;
    }
    case 'block_created':
    case 'session_view_changed':
      if (session && attached.has(session)) void sync(session);
      return;
    case 'block_event':
      blockEvent(e.payload);
  }
}

function blockEvent(e: { block_id: string; name: string; payload?: any }) {
  const t = byBlock.get(e.block_id);
  if (!t) return;
  const p = e.payload ?? {};
  if (e.name === 'process_changed')
    setBusy(t, busyOf(p.foreground, p.ancestors));
  else if (e.name === 'ports_changed') setPorts(t, p.ports);
  else if (e.name === 'child_exited') {
    t.status = 'exited';
    t.exitCode = p.exit_code ?? null;
    t.busy = null;
    finish(t, { shell: true, code: t.exitCode });
    t.exited.resolve();
    announce();
  }
}

let started = false;

/** Connects to Rex and follows it; Bica works without it, minus terminals. */
export function startTerminals() {
  if (started) return;
  started = true;
  onRexState((up) => (up ? void connected() : lost()));
  onRexEvent(onEvent);
  startRex();
}

// One new Rex session per workspace at a time.
const creating = new Map<string, Promise<string>>();

/** The Rex session of a workspace, made if it has none. */
async function sessionFor(cwd: string) {
  for (const [session, path] of attached) if (path === cwd) return session;
  let made = creating.get(cwd);
  if (!made) {
    made = (async () => {
      const { session_id } = await rexCall<{ session_id: string }>(
        'session.create',
        { label: sessionLabel(cwd) },
      );
      labels.set(session_id, sessionLabel(cwd));
      await attach(session_id, cwd);
      return session_id;
    })().finally(() => creating.delete(cwd));
    creating.set(cwd, made);
  }
  return made;
}

/**
 * The Rex session for `rex` commands an agent runs in `cwd`, so they land in
 * the workspace's session; null for a folder that isn't a workspace, or
 * without Rex.
 */
export async function rexSessionFor(cwd: string) {
  if (!rexUp()) return null;
  if (!workspaces.has(cwd)) await remap();
  if (!workspaces.has(cwd)) return null;
  return sessionFor(cwd).catch(() => null);
}

/** Closes a workspace's Rex sessions, with every terminal in them. */
export async function closeRexSessions(cwd: string) {
  // Closed on purpose: no note says their commands ended.
  for (const t of terminals.values()) if (t.cwd === cwd) t.done.clear();
  const destroyed = [...attached]
    .filter(([, path]) => path === cwd)
    .map(([session]) => rexCall('session.destroy', { session_id: session }));
  // As closeBlock, it answers once every shell has exited.
  await Promise.race([Promise.allSettled(destroyed), Bun.sleep(CLOSE_MS)]);
}

function shellName() {
  return (process.env.SHELL || 'shell').split('/').pop()!;
}

/** Opens a shell in a workspace, which runs `command` first if given; its id. */
export async function createTerminal(
  ref: WorkspaceRef,
  options: { command?: string; title?: string; startedBy?: string } = {},
) {
  if (!rexUp()) throw new Error(REX_MISSING);
  const project = await getProject(ref.projectId);
  if (!project.workspaces.some((w) => w.path === ref.cwd))
    throw new Error(`${ref.cwd} is not a workspace of ${project.name}`);
  workspaces.set(ref.cwd, ref.projectId);
  const command = options.command?.trim() || null;
  const label = (
    options.title?.trim() ||
    command?.slice(0, 60) ||
    shellName()
  ).slice(0, 128);
  const session = await sessionFor(ref.cwd);
  const { block_ids } = await rexCall<{ block_ids: string[] }>(
    'session.new_window',
    {
      session_id: session,
      window_label: label,
      focus: false,
      layout: {
        block: {
          flavor: SHELL_FLAVOR,
          label,
          options: {
            cwd: ref.cwd,
            size: { columns: 100, rows: 30 },
            // Kept after the shell exits, with its output, until closed.
            exit: { on_completion: false },
            // Typed ahead: the shell reads it once it is ready.
            ...(command && { initial_input: `${command}\n` }),
          },
        },
      },
    },
  );
  const block = block_ids[0]!;
  await facts.update((d) => {
    d[block] = {
      session,
      command,
      startedBy: options.startedBy ?? null,
      parent: options.startedBy ?? null,
    };
  });
  await sync(session);
  const t = byBlock.get(block);
  if (!t) throw new Error('Rex closed the terminal at once');
  announce();
  track('terminal_start', { by: options.startedBy ? 'agent' : 'user' });
  return t.id;
}

function get(id: string) {
  const t = terminals.get(id) ?? byBlock.get(`block:${id}`) ?? byBlock.get(id);
  if (!t) throw new Error(rexUp() ? `No terminal ${id}` : REX_MISSING);
  return t;
}

// Under Rex's message limit, with room for the JSON around it.
const WRITE_PART = 256_000;

// Rex runs writes side by side, so keystrokes could land out of order:
// each waits for the one before, per terminal.
const typing = new Map<string, Promise<unknown>>();

export function writeTerminal(id: string, data: string) {
  const t = get(id);
  if (t.status === 'exited')
    return Promise.reject(new Error('The terminal has exited'));
  const write = async () => {
    for (let i = 0; i < data.length; i += WRITE_PART)
      await terminalCall(t.session, t.block, 'write', {
        data: data.slice(i, i + WRITE_PART),
      });
  };
  const done = (typing.get(t.block) ?? Promise.resolve()).then(write, write);
  const queued = done.catch(() => {});
  typing.set(t.block, queued);
  void queued.then(() => {
    if (typing.get(t.block) === queued) typing.delete(t.block);
  });
  return done;
}

/**
 * Ctrl-C, then up to 3 s for the prompt. On purpose, so no note says the
 * command ended; a wait on it still ends.
 */
export async function interruptTerminal(id: string) {
  const t = get(id);
  if (t.status === 'exited') throw new Error('The terminal has exited');
  t.done.clear();
  if (t.busy === false) return;
  const prompt = waitFor(id, 3000, {});
  await writeTerminal(id, '\x03');
  await prompt;
}

export async function resizeTerminal(id: string, cols: number, rows: number) {
  const t = get(id);
  if (
    !Number.isInteger(cols) ||
    !Number.isInteger(rows) ||
    cols < 2 ||
    rows < 2
  )
    throw new Error('Expected a size in whole columns and rows');
  await terminalCall(t.session, t.block, 'resize', {
    columns: Math.min(cols, 500),
    rows: Math.min(rows, 200),
  });
}

/**
 * A fresh shell in place of the old one, in a new block, which runs the
 * first command again, or `command` instead; its id. A restart is on
 * purpose: no note says the old command ended.
 */
export async function restartTerminal(
  id: string,
  next?: { command?: string; startedBy?: string },
) {
  const t = get(id);
  const old = facts.read()[t.block];
  t.done.clear();
  const fresh = await createTerminal(
    { projectId: workspaces.get(t.cwd) ?? '', cwd: t.cwd },
    {
      command: next ? next.command : (old?.command ?? undefined),
      title: t.label,
    },
  );
  const block = terminals.get(fresh)!.block;
  await facts.update((d) => {
    d[block] = {
      session: t.session,
      command: d[block]?.command ?? null,
      startedBy: next?.startedBy ?? old?.startedBy ?? null,
      parent: next?.startedBy ?? old?.parent ?? null,
    };
  });
  await removeTerminal(id);
  return fresh;
}

/** Closes it in Rex, which ends its shell and what runs in it. */
export async function removeTerminal(id: string) {
  const t = terminals.get(id);
  if (!t) return;
  // Closed on purpose: no note says its command ended.
  t.done.clear();
  await closeBlock(t.session, t.block);
  drop(t);
  await facts.update((d) => {
    delete d[t.block];
  });
  announce();
}

/** Closes the terminals that archived sessions led. */
export async function closeTerminalsLedBy(sessions: string[]) {
  await Promise.all(
    list()
      .filter((t) => t.parent && sessions.includes(t.parent))
      .map((t) => removeTerminal(t.id)),
  );
}

/** Takes it from its session for good: archiving that session leaves it open. */
export async function detachTerminal(id: string) {
  const t = get(id);
  if (!facts.read()[t.block]?.parent) return;
  await facts.update((d) => {
    if (d[t.block]) d[t.block]!.parent = null;
  });
  announce();
}

// ---------- for agents: plain text ----------

export function terminalInfo(id: string) {
  return info(get(id));
}

export function terminalsIn(cwd: string) {
  return list().filter((t) => t.cwd === cwd);
}

export const allTerminals = list;
export { rexUp };

/** Settles when the command now running (or the next one) finishes, or the shell ends. */
export function commandDone(id: string) {
  const t = get(id);
  return new Promise<CommandEnd>((resolve) => {
    if (t.status === 'exited') resolve({ shell: true, code: t.exitCode });
    else t.done.add(resolve);
  });
}

/** Output as text: no colors, and only the last state of redrawn lines. */
function plain(output: string) {
  return Bun.stripANSI(output)
    .split('\n')
    .map((line) => {
      const parts = line.replace(/\r$/, '').split('\r');
      return parts.findLast((p) => p) ?? '';
    })
    .join('\n');
}

/**
 * The last `lines` lines of output, as text. Runs of blank lines count as
 * one: screen clears (Vite's, for one) leave dozens.
 */
export function tail(id: string, lines = 100) {
  const all = plain(get(id).output)
    .trimEnd()
    .split('\n')
    .filter((line, i, a) => line.trim() || (i > 0 && a[i - 1]!.trim()));
  const shown = all.slice(-lines).join('\n');
  return all.length > lines
    ? `[${all.length - lines} earlier lines not shown]\n${shown}`
    : shown;
}

/**
 * Waits up to `ms` for the running command to end (however it ends), the
 * shell to exit, `until` to show up in new output, or `signal`. Without
 * `until`, a terminal at its prompt returns at once.
 */
export async function waitFor(
  id: string,
  ms: number,
  { until, signal }: { until?: string; signal?: AbortSignal },
) {
  const t = get(id);
  if (t.status === 'exited' || (!until && t.busy === false) || signal?.aborted)
    return;
  let from = t.start + t.output.length;
  let run = t.run;
  const finished = t.finished;
  await new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(deadline);
      t.wake.delete(check);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const check = () => {
      // Drawn again from Rex: look from the start of the new screen.
      if (t.run !== run) {
        run = t.run;
        from = t.start;
      }
      const fresh = t.output.slice(Math.max(0, from - t.start));
      if (t.finished > finished || (until && plain(fresh).includes(until)))
        done();
    };
    const deadline = setTimeout(done, ms);
    t.wake.add(check);
    signal?.addEventListener('abort', done);
    void t.exited.promise.then(done);
  });
}

/** Waits until output has been quiet for `quiet` ms, or `ms` at most. */
export async function settle(id: string, ms: number, quiet = 1500) {
  const t = get(id);
  await new Promise<void>((resolve) => {
    let idle: ReturnType<typeof setTimeout> | undefined;
    const done = () => {
      clearTimeout(deadline);
      clearTimeout(idle);
      t.wake.delete(wake);
      resolve();
    };
    const wake = () => {
      clearTimeout(idle);
      idle = setTimeout(done, quiet);
    };
    const deadline = setTimeout(done, ms);
    t.wake.add(wake);
    void t.exited.promise.then(done);
  });
}
