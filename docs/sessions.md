# Sessions

A session is one conversation with an agent. It runs in one workspace ([projects.md](./projects.md)), with its own model and effort, a transcript, and a queue of prompts. You can run many at once and watch them all stream.

Sessions run on Pi Durable, which saves every turn and tool call before anyone sees it. A crash or restart loses nothing, and unfinished runs pick up where they stopped.

## Starting one

The home page is a composer with a model picker, and the project and workspace below it ([projects.md](./projects.md)). Your first prompt starts the session. Schedule…, under the send button's chevron, starts it later or on a repeat instead ([schedules.md](./schedules.md)). Until there is a session, a few prompts to try sit under the composer.

- The fast model names the session. Renaming by hand wins.
- Model and effort can change at any time, for that session only. Defaults live in Settings ([models.md](./models.md)).

## Composer

- Each session, the home page, and each workspace page keep their own draft on the device. Attached images last until a reload.
- ↑ at the start of the box steps back through the prompts you sent, and ↓ at the end steps forward.
- A long paste folds into a marker like `[Pasted text #1 · 40 lines]` and goes out in full.
- A pasted, picked, or dropped image puts a marker like `[Image #1]` at the caret, matching its thumbnail, as in Claude Code. The model gets each image right after its marker. Removing the thumbnail removes the marker, and Backspace right after a marker removes both.
- An image shows at once with a spinner while the browser shrinks it, and the send button spins while images upload.

Sent images are saved as files in the data folder's `attachments/`, named by content hash, and the prompt gives the agent each path, as Codex and Claude Code do. The model sees the pixels, and its tools can hand the file to a script. The files are copies of what the session holds, so they are never cleaned up, and a deleted file is saved again when its session opens.

## Steer, queue, stop

While the agent works, sending steers: the prompt joins the current run after the turn in progress, as Enter does in Pi, Codex, and Cursor. A prompt sent mid-run is nearly always about the work at hand.

The send spot holds one control:

- With nothing typed, it starts a [voice call](./voice.md), or stops while the agent works.
- Once you type, it turns blue and sends.
- While the agent works, it splits into Send now plus a chevron with Queue and Stop. On a phone the chevron is the only way to queue or stop while typing.

⌘Enter, or Queue, holds the prompt to start the next run. Steers and queued prompts wait on a tray above the composer, one line each, the same in every tab.

- Send now on a queued line turns it into a steer.
- Clicking a line takes the prompt back into the composer, to edit or to clear.
- When the agent takes a prompt, it glides from its line into the transcript, after affectUI's [Agent Steering](https://www.affectui.com/components/agent-steering).
- A failed run doesn't hold up the queue, so notes to a session nobody has open still get read.

Stop ends the run, from the composer, the sidebar, or ⌘K, and so does Esc twice in the composer. The prompts you typed and that still wait come back into that session's composer. Notes from Bica, messages from other sessions, and answers you gave on a card keep waiting, and the agent reads them with your next prompt.

## The transcript

The transcript shows your prompts with their images, the agent's replies, its thinking, tool calls, errors, and compactions.

- Thinking and tool calls between two replies fold into one quiet activity list, with a header such as "Worked for 18s · 6 tools, 1 thought", so replies stay the loudest thing on the page. Each call opens to its command and output, its diff, or its arguments.
- Running calls show a spinner, slow ones a timer, and failed ones say "Failed" in red.
- Notes from Bica and messages from other sessions show as a quiet row with the sender.
- Hover a reply to copy or fork it, and a prompt to copy it or see when you sent it. Code blocks get their own copy button.
- Hide thinking, in Settings → General, leaves thinking out on that device.

### Working and errors

- From your prompt until the run ends, one working line sits at the bottom, timed from the prompt. It shows a random coffee cup and espresso phrase, such as "Pulling a shot", which Bica writes so they cost no tokens.
- Pi Durable retries provider errors for a few minutes with growing waits, so a dropped network rides it out. The working line shows the retry with a countdown, and a retried attempt leaves no error row.
- A run that still fails shows one error, with the tries and a Retry button that answers again from where it stopped. Network errors read as what happened, such as "The connection dropped", with the raw text under Full response.
- An expired provider sign-in shows a short explanation and Sign in again, including in saved errors. The sign-in runs right in the transcript, and once it's done the turn is resent on its own. Its technical details stay folded under Full response. [Providers](./models.md) covers signing in again.

### Streaming and scrolling

- A streaming reply types in smoothly, trailing the model by a fraction of a second, after [assistant-ui's `useSmooth`](https://github.com/assistant-ui/assistant-ui/blob/main/packages/react/src/utils/smooth/useSmooth.ts). Each new paragraph, list item, or code block fades in.
- Replies already there when the page opens show at once, and so does a big catch-up, such as a reply that grew while its session was closed.
- At the bottom, the transcript follows new lines. Any scroll up lets go.
- Opening a session lands where you left it, for the tab's lifetime. A session you haven't opened yet lands at the end.

### Mermaid, links, and images

A ` ```mermaid ` block renders as a diagram once its fence closes, with [Pele](https://pele.run) in the theme's colors, the same renderer as `.mmd` files.

- A wide diagram fits the page and zooms with a pinch. A wide flowchart turns vertical on the phone.
- One that fails to parse shows as code with the reason, so you can ask the agent to fix it.
- Every agent is told replies render Mermaid, links, and images, so a reply about a product can link it and show a picture.

`bun packages/server/scripts/demo-session.ts` seeds a session with every kind of row.

## Status

Each session in the sidebar shows its status:

- Running: the agent is working.
- Retrying: the provider failed, and Pi Durable will try again.
- Failed: the last run ended in an error or without an answer, or its work is stuck.
- Waiting for you: the agent's form is open, or a call waits for your approval ([requests.md](./requests.md)).
- Unread: finished with a reply you haven't opened.
- Idle: everything else.

Needs you means Waiting for you, Unread, or Failed, in that order of urgency (`packages/shared/src/status.ts`).

- The status ring carries the color. The right end of a row shows a live clock while it runs, Waiting when it waits for you, or how long ago it last moved. A failed session shows a Failed tag.
- A run that ends without an answer says why at the end of the transcript, such as a model that's gone. A new prompt runs again.
- Work is stuck when its code is gone from Bica, such as a removed extension's tool. A strip above the composer says so, and Stop ends it.
- Read state lives on the server, so opening a session on the phone marks it read on the laptop too.
- A chime plays when a session stops, different for done, asking, and failed.

## Session actions

The sidebar row menu, ⌘K's This session group, and the ⋯ menu in the top bar offer the same actions: Stop, Mark as read or unread, Rename, Fork, Archive, Open in new tab, and Copy session ID. Each place leaves out what doesn't fit it. Rename edits the title in place, and a double-click on a sidebar row does the same.

## Forks

A fork is a new session with another one's history up to a chosen reply.

- It runs in the same workspace, so files are shared, not rolled back.
- It keeps the project, agent, and voice of the original.
- It is yours: it has no [parent](./orchestration.md).

A bot's own session can't be renamed, forked, or archived; Start a new session in its menu replaces it ([bots.md](./bots.md#its-session)).

## Archiving

Archive takes a session out of the sidebar, closes the [terminals](./terminals.md#parent-and-detach) it leads, and ends its [watches](./orchestration.md#watching). Nothing is deleted: ⌘K still finds it, and Unarchive, or sending it a prompt, brings it back.

- You can't archive a running session. An agent can, itself included: the session goes once its run and what is queued behind it end, and stays if that ends with an error or a question.
- Archiving a [parent](./orchestration.md#parents-and-child-sessions) asks which child sessions and running terminals go with it.
- The toast has Undo, which unarchives the sessions. Terminals closed with them stay closed, and detached child sessions stay detached.
- Archiving a worktree's last open session offers to remove the worktree instead of Undo ([projects](./projects.md#worktrees)).
- Sessions picked with ⌘ or shift click archive together without asking: running ones are skipped, and child sessions left out are detached.

## Other sessions

Agents start and follow sessions of their own, which stay normal sessions you can open and write to. A session an agent started shows a "Parent in charge" strip, and one another session watches shows a "Watched by" strip. [orchestration.md](./orchestration.md) covers who leads a session and who hears of its runs.
