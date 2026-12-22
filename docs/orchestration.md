# Orchestration

Orchestration is sessions working with other sessions. An agent can start, read, message, stop, and archive a session, and Bica tells it when that session finishes a run. There are no hidden subagents: every session an agent starts is a normal session you can open and write to.

## Parents and child sessions

A session an agent starts is a child session, and the agent's session is its parent. The parent leads it and gets a note each time it ends a run, with its last reply, and whether it failed, was stopped, or waits on you.

```
          you ── write, Detach ──┐
                                 ▼
 parent ──── session_start ────▶ child session
        ◀── note after each run ──
```

- In the sidebar, a child session sits under its parent when both work in the same workspace. Its top bar shows the parent before its title, and a "Parent in charge" strip above its composer links to the parent and holds Detach.
- You can write to a child session at any time, and it stays with its parent. Your words come before the parent's plan. The parent reads them in its next note, with the reply.
- Detach takes the child session from its parent for good. It's yours, the parent is told to leave it alone and hears nothing more, and a line in the transcript marks where.
- An agent can start a session detached, for work it hands off. That session is yours from the start.
- Only starting gives a session a parent, and agents can't change who leads one. Sessions you start and forks have none.
- A session that no longer leads one it started can't message, stop, or archive it, unless you tell it to.

Archiving a parent asks which of its open child sessions go with it, none picked, and which [terminals](./terminals.md#parent-and-detach) it leads to close, all picked. The rest are detached. With nothing to ask, it archives right away. `session_archive` and removing a worktree detach the child sessions and close the terminals without asking.

## Who hears what

Bica tells sessions about each other with notes, prompts from Bica itself. Notes go as steers, so a busy session hears at its next step.

When a session ends a run, a note goes to its parent and to the sessions that watch it, even with more queued behind it. Archiving a session tells nobody.

Nothing goes further up the tree. When a child session waits on you or fails, its parent settles it only if its instructions cover it, and otherwise says so in its own reply. So a question climbs one step at a time, and a bot hears of a session further down only through the child session it leads.

A message from `session_send` is one prompt to the receiver. The sender hears back only when the receiver answers with a message, or when it would get a note anyway. The message tells the receiver which.

Every prompt you didn't type, a note, a message, or the task from `session_start`, shows as a quiet row with the sender's name. The model reads it as a user message with a label, such as `[Note from Bica, not from the user]` or `[Message from "Title" (session 12), which reads your replies]`. The first task also says who leads the session.

## Watching

Any session can watch a session it doesn't lead, such as one it messaged for you. While it watches, it hears each run that session ends, as with a child session. Agents watch when you or their instructions ask, or when they need a message's result; [bots](./bots.md) do it most.

- The watched session shows a "Watched by" strip naming its watchers. Stop there ends every watch and tells the watchers.
- A session stops its own watch once that thread closes.
- Archiving either side ends the watch.

## The session tools

- `list` shows every project, workspace, session, and terminal. Agents are told to leave the rest alone unless you name it.
- `session_start` starts a child session with a prompt that stands on its own, in any workspace or a new worktree. With `detached`, it has no parent.
- `session_read` returns a session's status, who leads it, the requests it waits on, and its last messages.
- `session_send` sends a signed message, always as a steer: it joins the receiver's current run at its next step, or starts a run.
- `session_stop` stops a session's run. What it hasn't read waits for its next one, except prompts you typed: those are dropped, and the agent is told to tell you.
- `session_archive` archives a finished session, and can remove its worktree when nothing would be lost. A session archives itself only when you told it to. A running one goes [once it is done](./sessions.md#archiving).
- `session_watch` starts or stops a watch.
- `schedule` makes a schedule whose runs come back to the session or start as its child sessions ([schedules.md](./schedules.md)).

The tools name sessions by title, then id, and agents name them to you by title alone.

## Sources

- Claude Code's `SendMessage`, and Codex's `send_input` and `wait_agent`, which the session tools follow.
- Pi's custom messages ([extensions](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/extensions.md)) and Pi Durable's input `entry`, which hold the sender as data beside a label for the model, as Codex's typed `agent_message` does ([#28368](https://github.com/openai/codex/pull/28368)). Claude Code's parsed `<teammate-message>` tag can show raw ([#52554](https://github.com/anthropics/claude-code/issues/52554)).
- Claude's desktop app, whose nested sessions report each turn to their starter ([changelog](https://claude.com/docs/cowork/changelog)). Its `detach_session` is the model for Detach, and users asking to stop the reports ([#104683](https://github.com/anthropics/claude-code/issues/104683)) led to a detached start.
- Zendesk and Intercom stop their bot once a human takes over, and [`pi-cmux-orchestrator`](https://www.npmjs.com/package/@mporenta/pi-cmux-orchestrator) holds back once you type in one of its sessions.
- Claude Projects, [a coordinator with threads](https://support.claude.com/en/articles/9517075-what-are-projects), hears only from threads it started, which is why a bot can watch others too.
- The subscribe button of GitHub issues and Linear.
