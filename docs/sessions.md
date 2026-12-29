# Sessions

A session is one conversation with an agent. It runs in one workspace ([projects.md](./projects.md)), with its own model, transcript, and queue of prompts. You can run many at once and watch them all stream.

Pi Durable saves every step before anyone sees it. A crash or restart loses nothing, and unfinished runs pick up where they stopped.

## Starting one

The home page is a composer, with the project and workspace below it. Your first prompt starts the session, and the fast model names it. Schedule…, under the send button's chevron, starts it later or on a repeat ([schedules.md](./schedules.md)). Until you have a session, a few prompts to try sit under the composer.

You can rename a session, or change its model and effort, at any time. A model picked in a session applies to that session only.

## Writing a prompt

- Each session and page keeps its own draft on the device.
- ↑ at the start of the box steps back through the prompts you sent.
- A long paste folds into a marker and goes out in full.
- An image puts a marker like `[Image #1]` where you typed it, so you can refer to it. The agent sees the image, and also gets its path, so its tools can use the file.

## Steer, queue, stop

While the agent works, sending steers: the prompt joins the current run after the turn in progress. That is the default, as in Pi, Codex, and Cursor, because a prompt sent during a run is nearly always about the work at hand. ⌘Enter, or Queue in the send menu, holds the prompt for the next run instead.

Prompts the agent hasn't taken yet wait in lines above the composer, the same in every tab. Click one to take it back and edit it, or Send now to turn a queued one into a steer. A failed run doesn't hold up the queue, since many sessions work with nobody watching.

Stop ends the run, and so does Esc twice in the composer. Prompts you typed that still wait come back into the composer. Notes from Bica, messages from other sessions, and your answers on cards stay, and the agent reads them with your next prompt.

With nothing typed, the send button starts a [voice call](./voice.md), or stops the agent while it works.

## The transcript

Replies are the loudest thing on the page. The thinking and tool calls between two replies fold into one quiet line, such as "Worked for 18s · 6 tools", which opens to each call with its output or diff. Notes from Bica and messages from other sessions show as quiet rows with their sender.

- While the agent works, one line at the bottom shows a coffee cup, a phrase, and the time since your prompt.
- A streaming reply types in smoothly and the page follows it, until you scroll up.
- Replies render Markdown, with diagrams for `mermaid` blocks. A diagram that fails to parse shows its code and the reason. An image can be a file on the dev machine, such as a screenshot the agent took. Once the file is gone, a link with its description stays. File paths in replies open in Bica ([files.md](./files.md#links-in-replies)).

When a provider fails, Pi Durable retries for a few minutes with growing waits, enough to ride out a dropped connection. A run that still fails shows one error with a Retry button, which goes on from where it stopped. An expired sign-in shows Sign in again right there ([models.md](./models.md#when-a-sign-in-expires)).

`bun packages/server/scripts/demo-session.ts` makes a session with every kind of row, for working on the transcript.

## Status

- Running: the agent is working.
- Retrying: the provider failed, and Bica will try again.
- Waiting for you: the agent asked something, or a call needs your approval ([requests.md](./requests.md)).
- Unread: it finished with a reply you haven't opened.
- Failed: the last run ended in an error or without an answer.
- Idle: everything else.

"Needs you" means Waiting for you, Unread, or Failed, most urgent first. Read state lives on the server, so a session you open on the phone is read on the laptop too. A chime plays when a session stops, different for done, asking, and failed.

A session can also get stuck, when an update removed the code its work depends on, such as a tool. A strip above the composer says so, and its Stop button ends that work.

## Forks

A fork is a new session with another one's history up to a reply you choose. It runs in the same workspace, so files are shared, not rolled back. It keeps the original's agent and model, but has no [parent](./orchestration.md).

## Archiving

Archive takes a session out of the sidebar. Nothing is deleted: ⌘K and the project's Archived list still find it, and Unarchive or a new prompt from you brings it back.

- Archiving closes the [terminals](./terminals.md#parent-and-detach) the session leads and ends its [watches](./orchestration.md#watching). Its child sessions become yours.
- When it leads open child sessions or terminals still running a command, a dialog asks which go with it.
- You can't archive a running session. An agent can ask to: the session then goes once its work ends, unless it ends with an error or a question, so you don't miss it.
- Archiving a worktree's last session offers to remove the worktree.
- Several sessions picked in the sidebar archive together without asking, and running ones are skipped.

A bot's own session can't be renamed, forked, or archived ([bots.md](./bots.md#its-session)).
