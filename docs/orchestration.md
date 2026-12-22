# Orchestration

Orchestration is sessions working with other sessions. An agent can start, read, message, stop, and archive a session, and hears when that session finishes a run. There are no hidden subagents: every session an agent starts is a normal one that you can open and write to.

## Parents and child sessions

A session an agent starts is a child session, and the agent's own session is its parent. The parent leads it, and gets a note with the last reply each time the child ends a run.

- In the sidebar, a child session sits under its parent when both work in the same workspace. A "Parent in charge" strip above its composer links to the parent.
- You can write to a child session at any time. Your words come before the parent's plan, and the parent reads them in its next note.
- Detach, on that strip, makes the child session yours for good. The parent is told to leave it alone and hears nothing more.
- An agent can also start a session detached, for work it hands off. That one is yours from the start.

Sessions you start or fork have no parent, and an agent can't become one later. Once a session is yours, the agent that started it can't message, stop, or archive it unless you tell it to.

A child session runs on its parent's model. A bot's child sessions run on your default model instead, since a bot's own model is picked for talking.

[Archiving](./sessions.md#archiving) a parent leaves the child sessions you don't pick open, and they become yours.

## Who hears what

Bica tells sessions about each other with notes. A note joins the run in progress, so a busy session hears it at its next step, and an idle one wakes up.

When a session ends a run, its parent and the sessions that watch it get a note. Nothing goes further up. If a child session fails or has a question, its parent settles it only when its instructions cover it, and otherwise says so in its own reply. So a question climbs one step at a time, instead of waking every session above.

An agent can also send a message to another session. It hears back only if that session answers with a message, or if it would get a note anyway, and the receiver is told which.

Notes and messages show in the transcript as quiet rows with their sender. The model reads them with a label in front, so it never takes one for your words.

## Watching

A session can watch one it doesn't lead, to hear each run that session ends. Agents do this when you ask, or when they need the result of a message they sent. The watched session shows a "Watched by" strip, where you can stop it. Archiving either side ends the watch.

## The session tools

- `list` shows every project, workspace, session, and terminal. Agents are told to leave alone what isn't theirs unless you name it.
- `session_start` starts a child session, in any workspace or in a new worktree. Its prompt must stand on its own, since the new session sees nothing of the conversation.
- `session_read` reads a session's status, what it waits on, and its last messages.
- `session_send` sends it a message.
- `session_stop` stops its run. Prompts you had queued there are dropped, and the agent has to tell you which.
- `session_archive` archives it, and can remove its worktree when nothing would be lost. An agent archives its own session only when you told it to.
- `session_watch` starts or stops a watch.
- `schedule` makes a prompt that fires later ([schedules.md](./schedules.md)).

Agents call sessions by title when they talk to you, since you don't know their ids.

## Sources

- Claude Code's `SendMessage` and Codex's `send_input`, which the session tools follow, and Codex's [agent messages](https://github.com/openai/codex/pull/28368), which carry their sender.
- Claude's desktop app, whose nested sessions [report each turn](https://claude.com/docs/cowork/changelog) to their starter. Its `detach_session` is the model for Detach, and users asking to [stop the reports](https://github.com/anthropics/claude-code/issues/104683) led to a detached start.
- Zendesk and Intercom, whose bots stop once a human takes over.
- Claude Projects, whose [coordinator](https://support.claude.com/en/articles/9517075-what-are-projects) hears only from threads it started, which is why sessions here can watch others too.
