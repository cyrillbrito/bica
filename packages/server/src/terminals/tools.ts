import { bool, num, obj, opt, str } from '@earendil-works/pi-schema';
import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import type { TerminalInfo } from '@bica/shared/protocol';
import { sessionWorkspace } from '../sessions/store';
import { onSteer, tell } from '../sessions/prompts';
import {
  commandDone,
  createTerminal,
  interruptTerminal,
  removeTerminal,
  restartTerminal,
  settle,
  tail,
  terminalInfo,
  terminalsIn,
  waitFor,
  writeTerminal,
} from './terminals';

// Like Codex's exec_command / write_stdin and Claude Code's background bash,
// but each terminal is a shell in Rex that the user sees in the sidebar and
// the Rex app, can type into, restart, and close. Output comes back as plain
// text, the tail only. Only these tools can wake an idle agent, end a wait
// when a message arrives, and tie a terminal to its session.
// Starting a name again reruns it in the same terminal, as Zed's tasks do,
// so restarting a dev server never leaves a dead one behind.

const MAX_WAIT = 120;
// Long enough for a test suite or a build; a message ends the wait early.
const MAX_READ_WAIT = 1800;
function seconds(value: number | undefined, fallback: number, max = MAX_WAIT) {
  return Math.min(Math.max(value ?? fallback, 0), max) * 1000;
}

/** What a terminal is doing, in a few words; `list` uses it too. */
export function terminalState(t: TerminalInfo) {
  if (t.status === 'exited') return `shell exited with code ${t.exitCode}`;
  if (t.busy) return 'running a command';
  if (t.busy === false) return 'at the prompt';
  return 'running';
}

function report(id: string, lines?: number) {
  const t = terminalInfo(id);
  const output = tail(id, lines);
  return {
    output: [
      {
        type: 'text' as const,
        text: `Terminal ${id} "${t.title}": ${terminalState(t)}.\n\n${output || '(no output yet)'}`,
      },
    ],
    details: { terminalId: id },
  };
}

const USER_ASKED = opt(
  bool({
    description:
      'Only for a terminal you started that the user has taken over. true: they told you to do this',
  }),
);

/** As with sessions, a terminal's starter backs off once it's detached. */
function checkInCharge(t: TerminalInfo, me: string, userAsked?: boolean) {
  if (t.startedBy !== me || t.parent === me || userAsked) return;
  throw new Error(
    `You started terminal ${t.id} "${t.title}", but it has no parent now, so it's the user's. Leave it to them: read it, or open your own with another name. Pass \`user_asked\` only if they told you to do this.`,
  );
}

/** The session hears when the terminal's command finishes. */
async function notifyWhenDone(id: string, session: string) {
  const end = await commandDone(id);
  // Read now: a terminal being closed is gone a moment later, and closing
  // one needs no note.
  let note: string;
  try {
    const t = terminalInfo(id);
    // Detached since: the user's now, so its starter hears nothing more.
    if (t.startedBy === session && t.parent !== session) return;
    note = `${
      end.shell
        ? `The shell in terminal ${id} "${t.title}" ended${end.code === null ? '' : ` with exit code ${end.code}`}.`
        : `In terminal ${id} "${t.title}", the command finished. Its exit code isn't known: read the output.`
    }\n\n${tail(id, 20)}`;
  } catch {
    return;
  }
  await tell(session, note);
}

function notify(fallback: string) {
  return opt(
    bool({
      description: `true: get a note with the last lines when the command ends, even if you are idle by then. ${fallback}`,
    }),
  );
}

const terminalStart = defineTool({
  name: 'terminal_start',
  description:
    'Run anything that keeps going, such as a dev server, a watcher, or a REPL, in a terminal in your folder, never with `&` or nohup in bash. The user sees it and can type into it. Check `list` first: it may already run. To restart one of yours, start its name again, which replaces it. Returns the output once it settles.',
  parameters: obj(
    {
      command: opt(str({ description: 'A shell command to run first' })),
      name: opt(
        str({
          description:
            'Shown in the sidebar, such as "dev server". Default: the command',
        }),
      ),
      notify: notify('Default: true when you give a command.'),
      wait: opt(
        num({
          description: `Most seconds to wait for output to settle (default 10, max ${MAX_WAIT})`,
        }),
      ),
    },
    { open: true },
  ),
  execute: async ({ command, name, notify, wait }, api) => {
    const session = String(api.conversationId);
    const workspace = await sessionWorkspace(api.conversationId);
    const title = name?.trim() || command?.trim().slice(0, 60);
    const same = title
      ? terminalsIn(workspace.cwd).find((t) => t.title === title)
      : undefined;
    if (same && same.status !== 'exited' && same.parent !== session)
      throw new Error(
        `Terminal ${same.id} "${title}" is already open here and isn't yours. Read it with terminal_read, or pick another name.`,
      );
    const id = same
      ? await restartTerminal(same.id, { command, startedBy: session })
      : await createTerminal(workspace, {
          command,
          title: name,
          startedBy: session,
        });
    if (command?.trim() && notify !== false) void notifyWhenDone(id, session);
    await settle(id, seconds(wait, 10));
    return report(id);
  },
});

const terminalRead = defineTool({
  name: 'terminal_read',
  description:
    "Read a terminal's state and latest output. To wait for a long command, use `wait` here, not sleep in bash: about as long as you expect it to take, so a stuck one doesn't hold you.",
  parameters: obj(
    {
      id: str({ description: 'The terminal id' }),
      lines: opt(num({ description: 'How many last lines (default 100)' })),
      wait: opt(
        num({
          description: `Most seconds to wait first (default 0, max ${MAX_READ_WAIT}). Ends early when the command finishes, \`until\` shows up, or a message arrives for you`,
        }),
      ),
      until: opt(
        str({
          description:
            'Text to wait for in new output, e.g. a server\'s "ready" line',
        }),
      ),
    },
    { open: true },
  ),
  execute: async ({ id, lines, wait, until }, api, context) => {
    if (wait) {
      const steered = new AbortController();
      const stop = await onSteer(String(api.conversationId), () =>
        steered.abort(),
      );
      try {
        await waitFor(id, seconds(wait, 0, MAX_READ_WAIT), {
          until,
          signal: context.abortSignal
            ? AbortSignal.any([context.abortSignal, steered.signal])
            : steered.signal,
        });
      } finally {
        stop();
      }
    }
    return report(id, lines);
  },
});

const terminalSend = defineTool({
  name: 'terminal_send',
  description:
    'Type into a terminal you started or the user named. End with "\\n" to press Enter. Returns the output once it settles.',
  parameters: obj(
    {
      id: str({ description: 'The terminal id' }),
      input: str({
        description: 'The text to type; may be empty with `interrupt`',
      }),
      interrupt: opt(
        bool({
          description: 'true: press Ctrl-C first and wait for the prompt',
        }),
      ),
      notify: notify('Default: false.'),
      wait: opt(
        num({
          description: `Most seconds to wait for output to settle (default 3, max ${MAX_WAIT})`,
        }),
      ),
      user_asked: USER_ASKED,
    },
    { open: true },
  ),
  execute: async ({ id, input, interrupt, notify, wait, user_asked }, api) => {
    const t = terminalInfo(id);
    checkInCharge(t, String(api.conversationId), user_asked);
    if (t.status === 'exited')
      throw new Error(
        'The terminal has exited. terminal_start with its name opens it again.',
      );
    if (interrupt) await interruptTerminal(id);
    if (notify) void notifyWhenDone(id, String(api.conversationId));
    if (input) await writeTerminal(id, input);
    await settle(id, seconds(wait, 3), 500);
    return report(id, 50);
  },
});

const terminalStop = defineTool({
  name: 'terminal_stop',
  description: `Close a terminal you started, and what runs in it, once you are done with it, unless the user wants it kept. Returns its last lines.`,
  parameters: obj(
    {
      id: str({ description: 'The terminal id' }),
      user_asked: USER_ASKED,
    },
    { open: true },
  ),
  execute: async ({ id, user_asked }, api) => {
    const t = terminalInfo(id);
    checkInCharge(t, String(api.conversationId), user_asked);
    const { title } = t;
    const last = tail(id, 20);
    await removeTerminal(id);
    return {
      output: [
        {
          type: 'text' as const,
          text: `Closed terminal ${id} "${title}". Its last lines:\n\n${last || '(no output)'}`,
        },
      ],
    };
  },
});

export const TerminalTools = defineExtension({
  name: 'terminal-tools',
  tools: [terminalStart, terminalRead, terminalSend, terminalStop],
});
