import {
  bool,
  lit,
  num,
  obj,
  opt,
  str,
  union,
} from '@earendil-works/pi-schema';
import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import type { ConversationId } from '@earendil-works/pi-durable';
import type { SessionStatus } from '@bica/shared/protocol';
import type { Sender } from '@bica/shared/transcript';
import { isBusy } from '@bica/shared/status';
import { CHATS_ID } from '@bica/shared/projects';
import { listProjects } from '../projects/projects';
import { allTerminals, rexUp } from '../terminals/terminals';
import { terminalState } from '../terminals/tools';
import { spawnSession } from '../create-session';
import { archiveWithWorktree } from '../projects/worktrees';
import { archiveIfAsked, watch } from './notes';
import { send, stop } from '../sessions/prompts';
import {
  lastPrompt,
  named,
  readSession,
  recentMessages,
} from '../sessions/read';
import { editSession, listSessions } from '../sessions/store';
import { scheduleTool } from '../schedules/tool';

function text(value: string) {
  return {
    output: [{ type: 'text' as const, text: value }],
  };
}

const STATUS: Record<SessionStatus, string> = {
  running: 'running',
  retrying: 'running, retrying after an error',
  waiting: 'waiting for an answer',
  error: 'stopped with an error',
  // Unread: the agent should know the user hasn't seen this reply yet.
  done: "idle, with a reply the user hasn't opened",
  idle: 'idle',
};

/** Another session; acting on your own one would loop. */
function other(id: string, self: ConversationId) {
  if (id === String(self)) throw new Error('That is this session');
  return id;
}

const USER_ASKED = opt(
  bool({
    description:
      'Only for a session you started that the user has taken over, or to archive this one. true: they told you to do this',
  }),
);

/**
 * A session's starter backs off once it's no longer the parent, unless the
 * user says so.
 */
function checkInCharge(
  target: {
    id: string;
    title: string;
    startedBy: string | null;
    parent: string | null;
  },
  me: string,
  userAsked: boolean | undefined,
  action: 'archive' | 'message' = 'message',
) {
  if (target.startedBy !== me || target.parent === me || userAsked) return;
  const why = `You started ${named(target)}, but it has no parent now, so it's the user's`;
  throw new Error(
    action === 'archive'
      ? `${why}, and the user may still want it. Leave it open, or ask them in your reply. Pass \`user_asked\` only if they told you to archive it.`
      : `${why}. Leave it to the user: tell them what you wanted it to know instead. Pass \`user_asked\` only if they told you to do this.`,
  );
}

const sessionStart = defineTool({
  name: 'session_start',
  description:
    "Start a separate session, when the user or your instructions ask to split work up. It's your child session: you get a note each time it ends a turn, and can message it with session_send. The user sees it in their list, and can steer it or take it over. Sessions in one folder share its files, so give each its own part of the code or its own worktree.",
  parameters: obj(
    {
      prompt: str({
        description:
          'The full task. It sees nothing of this conversation, so include the files, your findings, what done looks like, and what its last reply should show',
      }),
      folder: opt(
        str({
          description:
            'Full path of a project or worktree to start in. Default: your folder',
        }),
      ),
      worktree: opt(
        bool({
          description:
            'true: start in a new worktree of that project, on a new branch from the default one',
        }),
      ),
      detached: opt(
        bool({
          description:
            "true: it's the user's from the start, and you hear nothing of it",
        }),
      ),
      effort: opt(
        union([lit('low'), lit('medium'), lit('high')], {
          description: 'How hard it thinks. Only when the user asked for one',
        }),
      ),
    },
    { open: true },
  ),
  execute: async ({ prompt, folder, worktree, detached, effort }, api) => {
    if (!prompt.trim()) throw new Error('The prompt is empty');
    const { id, warning } = await spawnSession(
      api.conversationId,
      prompt,
      `start_session:${api.callId}`,
      folder,
      worktree,
      detached,
      effort,
    );
    return {
      ...text(`Started session ${id}.${warning ? ` ${warning}` : ''}`),
      details: { sessionId: id },
    };
  },
});

const sessionRead = defineTool({
  name: 'session_read',
  description:
    'Read another session: its title, folder, status, the questions it waits on, and its last messages.',
  parameters: obj(
    {
      id: str({ description: 'The session id' }),
      messages: opt(
        num({
          description:
            'How many recent prompts and replies, oldest first. Default 1: its last reply',
        }),
      ),
    },
    { open: true },
  ),
  execute: async ({ id, messages }, api) => {
    const s = await readSession(other(id, api.conversationId));
    const count = Math.min(Math.max(Math.round(messages ?? 1), 1), 50);
    const [recent, last, all] = await Promise.all([
      recentMessages(s.id, count),
      lastPrompt(s.id),
      listSessions(),
    ]);
    const me = String(api.conversationId);
    const name = (id: string) => {
      const found = all.find((o) => o.id === id);
      return found ? named(found) : `session ${id}`;
    };
    const who = (sender?: Sender) => {
      if (!sender) return 'the user';
      if (!sender.session) return 'Bica';
      return sender.session === me ? 'you' : name(sender.session);
    };
    const whose = s.parent
      ? s.parent === me
        ? ' It is your child session: you hear each turn it ends.'
        : ` Its parent is ${name(s.parent)}.`
      : s.startedBy === me
        ? " You started it, but it has no parent now, so it is the user's."
        : " It has no parent, so it is the user's.";
    const watched = s.watchedBy.includes(me) ? ' You watch it.' : '';
    const parts = [
      `${named(s)} in ${s.cwd}: ${s.archivedAt ? 'archived' : STATUS[s.status]}.${whose}${watched}${last ? ` Last prompt from: ${who(last.sender)}.` : ''}`,
    ];
    if (s.waits.length)
      parts.push(
        `It waits for the user:\n${s.waits.map((w) => `- ${w}`).join('\n')}\nAnswer a question for the user with session_send only if they told you the answer.`,
      );
    parts.push(
      count === 1
        ? `Last reply:\n${s.reply || '(none yet)'}`
        : recent
            .map(
              (m) =>
                `${m.from === 'prompt' ? `Prompt from ${who(m.sender)}` : 'Reply'}:\n${m.text}`,
            )
            .join('\n\n') || '(no messages yet)',
    );
    return {
      ...text(parts.join('\n\n')),
      details: { sessionId: s.id },
    };
  },
});

const sessionArchive = defineTool({
  name: 'session_archive',
  description: `Archive a session you started or the user named: it leaves their list, and its terminals close. They can bring it back. A running one goes once its turn ends well. Do it once the result of a lookup or a check is in your reply, and say so there. Keep a session the user might continue: they asked for it, or it holds a decision, unmerged work, or a question.`,
  parameters: obj(
    {
      id: str({ description: 'The session id' }),
      remove_worktree: opt(
        bool({
          description:
            'true: also remove its worktree and local branch, unless that would lose work or another session is in it',
        }),
      ),
      user_asked: USER_ASKED,
    },
    { open: true },
  ),
  execute: async ({ id, remove_worktree, user_asked }, api) => {
    const self = id === String(api.conversationId);
    if (self && !user_asked)
      throw new Error(
        'Archive this session only when the user told you to, then pass `user_asked`.',
      );
    const s = await readSession(id);
    if (!self)
      checkInCharge(s, String(api.conversationId), user_asked, 'archive');
    if (!self && !isBusy(s.status)) {
      const worktree = await archiveWithWorktree(id, !!remove_worktree);
      return text(`Archived ${named(s)}. ${worktree}`.trim());
    }
    // A session that reports done with session_send is still in its turn,
    // so it waits for the end (notes.ts), and its final reply lands first.
    await editSession(Number(id) as ConversationId, (meta) => {
      meta.archiveAfterRun = { worktree: !!remove_worktree };
    });
    // It may have ended between the read and the flag.
    await archiveIfAsked(id);
    const worktree = remove_worktree
      ? ', and its worktree removed if nothing would be lost'
      : '';
    return text(
      self
        ? `This session is archived once this turn ends${worktree}. Finish your reply as usual.`
        : `${named(s)} is still in its turn: it is archived once that ends${worktree}, unless it ends with an error or a question.`,
    );
  },
});

const sessionSend = defineTool({
  name: 'session_send',
  description: `Message your child sessions, your parent, or a session the user named. It arrives at that session's next step, even mid-turn, and starts an idle one. You get a note when a child session or one you watch ends its turn. Ask any other to answer with session_send.`,
  parameters: obj(
    {
      id: str({ description: 'The session id' }),
      message: str({ description: 'What to tell or ask it' }),
      user_asked: USER_ASKED,
    },
    { open: true },
  ),
  execute: async ({ id, message, user_asked }, api) => {
    other(id, api.conversationId);
    const [me, target] = await Promise.all([
      readSession(String(api.conversationId)),
      readSession(id),
    ]);
    if (target.archivedAt)
      throw new Error(
        `${named(target)} is archived, so nothing reads it. Say it in your reply instead, or ask the user to bring the session back.`,
      );
    checkInCharge(target, me.id, user_asked);
    await send(id, {
      from: { session: me.id },
      text: message,
      requestId: `session_send:${api.callId}`,
      whenBusy: 'steer',
    });
    return text(`Sent to ${named(target)}.`);
  },
});

const sessionStop = defineTool({
  name: 'session_stop',
  description: `Stop the turn of a session you started or the user named. The session stays, and a later session_send starts it again.`,
  parameters: obj(
    {
      id: str({ description: 'The session id' }),
      user_asked: USER_ASKED,
    },
    { open: true },
  ),
  execute: async ({ id, user_asked }, api) => {
    other(id, api.conversationId);
    const s = await readSession(id);
    checkInCharge(s, String(api.conversationId), user_asked);
    const dropped = await stop(id);
    return text(
      `Stopped ${named(s)}.${dropped.length ? ` Prompts the user had queued there were dropped, so tell them:\n${dropped.map((p) => `- ${p.prompt}`).join('\n')}` : ''}`,
    );
  },
});

const sessionWatch = defineTool({
  name: 'session_watch',
  description:
    "Start or stop watching a session that isn't your child: you get a note with its reply at the end of each turn. Watch one whose result the user wants or you need, and stop once that is settled, since every note costs you a turn.",
  parameters: obj(
    {
      id: str({ description: 'The session id' }),
      watch: bool({ description: 'true: start watching; false: stop' }),
    },
    { open: true },
  ),
  execute: async ({ id, watch: on }, api) => {
    other(id, api.conversationId);
    const s = await readSession(id);
    if (on && s.archivedAt)
      throw new Error(`${named(s)} is archived, so it has no turns to watch.`);
    await watch(id, String(api.conversationId), on);
    return text(
      on
        ? `Watching ${named(s)}: you hear each turn it ends, until you stop or it's archived.`
        : `Stopped watching ${named(s)}.`,
    );
  },
});

const list = defineTool({
  name: 'list',
  description: `List every project, worktree, open session, and terminal in Bica, with its status and whether it is yours. Leave the others alone unless the user names them, and call a session by its title when you talk to the user, since they don't know its id.`,
  parameters: obj(
    {
      archived: opt(
        bool({
          description:
            'true: the last 50 archived sessions instead. session_read reads them too',
        }),
      ),
    },
    { open: true },
  ),
  execute: async ({ archived }, api) => {
    const me = String(api.conversationId);
    const mine = (by: string | null) => (by === me ? ', started by you' : '');
    const yours = (s: {
      startedBy: string | null;
      parent: string | null;
      watchedBy: string[];
    }) =>
      (s.parent === me
        ? ', your child session'
        : s.startedBy === me
          ? ", started by you, now the user's"
          : '') + (s.watchedBy.includes(me) ? ', watched by you' : '');
    const [projects, all] = await Promise.all([listProjects(), listSessions()]);
    if (archived) {
      const gone = all
        .filter((s) => s.archivedAt)
        .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0))
        .slice(0, 50);
      return text(
        gone
          .map(
            (s) =>
              `${named(s)} in ${s.cwd}, archived ${new Date(s.archivedAt ?? 0).toISOString().slice(0, 10)}${mine(s.startedBy)}`,
          )
          .join('\n') || 'No archived sessions.',
      );
    }
    const open = all.filter((s) => !s.archivedAt);
    const terminals = allTerminals();
    const lines: string[] = [];
    const self = open.find((s) => s.id === me);
    if (self) lines.push(`You are ${named(self)}, in ${self.cwd}.`, '');
    if (!rexUp())
      lines.push(
        "Terminals: none, since Rex, which runs them, isn't running.",
        '',
      );
    for (const p of projects) {
      if (p.id === CHATS_ID) continue;
      lines.push(p.bot ? `${p.name}'s workspace (a bot's)` : p.name);
      for (const w of p.workspaces) {
        const here = open.filter((s) => s.cwd === w.path);
        const shells = terminals.filter((t) => t.cwd === w.path);
        if (!w.main && !here.length && !shells.length) continue;
        lines.push(
          `  ${w.main ? 'main' : `worktree ${w.branch ?? '(detached)'}`}  ${w.path}`,
        );
        for (const s of here)
          lines.push(
            `    ${named(s)}: ${STATUS[s.status]}${s.id === me ? ' (you)' : yours(s)}`,
          );
        for (const t of shells)
          lines.push(
            `    terminal ${t.id} "${t.title}": ${terminalState(t)}${t.parent === me ? ', yours' : t.startedBy === me ? ", started by you, now the user's" : ''}`,
          );
      }
    }
    return text(lines.join('\n'));
  },
});

export const SessionTools = defineExtension({
  name: 'session-tools',
  tools: [
    sessionStart,
    sessionRead,
    sessionSend,
    sessionStop,
    sessionArchive,
    sessionWatch,
    list,
    scheduleTool,
  ],
});
