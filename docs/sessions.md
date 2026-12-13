# Sessions

A session is one conversation with an agent. It runs in one workspace ([projects.md](./projects.md)), with its own model and effort, a transcript, and a queue of prompts. You can run many at once and watch them all stream.

Sessions run on Pi Durable, which saves every turn and tool call before anyone sees it. A crash or restart loses nothing, and unfinished runs pick up where they stopped.

## Starting one

The home page is the composer and nothing else: a model in it, and the project and workspace below it ([projects.md](./projects.md)). It starts the session with your first prompt. Schedule…, under the send button's chevron, starts it later or on a repeat instead ([schedules.md](./schedules.md)). The fast model names the session, and renaming by hand wins. Model and effort can change at any time, for that session only. Defaults live in Settings ([models.md](./models.md)).

## The transcript

The transcript shows your prompts with their images, the agent's replies, its thinking, tool calls, errors, and compactions.

- Thinking and tool calls between two replies fold into one activity list, with a header such as "Worked for 18s · 6 tools, 1 thought". They are quiet rows with no card around them, as in Claude and ChatGPT, so the replies stay the loudest thing on the page. Each call opens to its command and output, its diff, or its arguments.
- Running calls show a spinner, slow ones a timer, and failed ones say "Failed" in red.
- An expired provider sign-in shows a short explanation and Open Providers, including in saved errors. Its technical details stay folded under Full response. [Providers](./models.md) covers signing in again.
- From your prompt until the run ends, one working line sits at the bottom, timed from the prompt, as Claude Code and Codex keep one status line per turn. The activity header shows only its counts while it runs. A provider error waiting to retry shows on that line too, with a countdown, and a failed attempt that was retried leaves no error row. Pi Durable retries up to 8 times with growing waits, about 4 minutes in all, so a dropped network on a train rides it out. A run that still fails shows one error, with the tries and a Retry button that answers again from where it stopped. Network errors read as what happened, such as "The connection dropped", with the raw text under Full response.
- The line picks at random, once per run, a coffee cup (steam rising, or filling up) and an espresso phrase such as "Pulling a shot". Bica writes the phrases, so they cost no tokens.
- A streaming reply types in. Pi Durable saves it in chunks every ~100 ms, and the browser reveals each chunk over the next frames, faster when it falls behind, so it trails the model by at most about a quarter second (`markdown/smooth-text.ts`, after [assistant-ui's `useSmooth`](https://github.com/assistant-ui/assistant-ui/blob/main/packages/react/src/utils/smooth/useSmooth.ts)). Replies already there when the page opens show at once, and so does a catch-up of more than 400 characters, such as a reply that grew while its session was closed.
- Each new paragraph, list item, or code block of a streaming reply fades in as it starts, except in a catch-up.
- While you're at the bottom, the transcript follows new lines on a spring instead of jumping, so a steady stream scrolls as one motion (`@bica/ui/scroll/stick-to-bottom`, with the spring of StackBlitz's [use-stick-to-bottom](https://github.com/stackblitz-labs/use-stick-to-bottom)). Opening a session lands where you left it, for the tab's lifetime: at the end, following, if you were there, or at the same place otherwise. A session you haven't opened yet lands at the end at once.
- Hover a reply to copy or fork it, and a prompt to copy it or see when you sent it. Code blocks get their own copy button.
- A ` ```mermaid ` block renders as a diagram once its fence closes, with the same renderer as `.mmd` files (`markdown/Mermaid.tsx`). [Pele](https://pele.run), Obsidian's Mermaid renderer, draws it in the theme's colors through CSS variables, so a theme change needs no redraw. It loads on the first diagram, and each diagram type's code only when one needs it. A diagram wider than the page fits and zooms with a pinch, and a wide flowchart turns vertical on the phone. One that fails to parse shows as code, with the reason under it, so you can ask the agent to fix it. Every agent is told replies render Mermaid, links, and images, so a reply about a shop or a product can link it and show a picture.
- Notes from Bica and messages from other sessions show as a quiet row with the sender.
- Hide thinking, in Settings → General, leaves thinking out on that device.

`bun packages/server/scripts/demo-session.ts` seeds a session with every kind of row.

## Steer, queue, stop

While the agent works, sending steers: the prompt joins the current run after the turn in progress, as Enter does in Pi, Codex, and Cursor, since a prompt sent mid-run is nearly always about the work at hand. One control sits in the send spot. With nothing typed it starts a [voice call](./voice.md), or stops while the agent works, and the call moves beside it; both are grey. Once you type it turns blue and sends, and while the agent works it splits into send now plus a chevron with Queue and Stop, as in Cursor. ⌘Enter, or Queue under the chevron, queues the prompt instead, to start the next run. On a phone the chevron is the only way to queue or stop while typing. Both wait on a tray above the composer until taken, one quiet line each, marked by an icon: dark for sending now, grey for queued. Every tab sees the same queue.

- Send now on a queued line turns it into a steer.
- Clicking a line, or its arrow, takes the prompt back into the composer, to edit or to clear. There is no separate remove.
- When the agent takes a prompt from the queue, it glides from its line into the transcript, after affectUI's [Agent Steering](https://www.affectui.com/components/agent-steering), so you see which note went in (`sessions/queue-glide.ts`).
- Stop ends the run, and what waits comes back into the composer. Esc twice in the composer stops too, even while typing.
- A run that fails doesn't hold up the queue: the next queued prompt runs anyway, so notes to a session nobody has open still get read.

## Other sessions

Agents start and follow sessions of their own, which stay normal sessions you can open and write to. A session an agent started shows a "Parent in charge" strip, and one another session watches, usually a [bot](./bots.md)'s, a "Watched by" strip. [orchestration.md](./orchestration.md) covers who leads a session and who hears of its runs.

## Composer

- Each session, the home page, and each workspace page keep their own draft on the device. Attached images last until a reload.
- ↑ at the very start of the box steps back through the prompts you sent, and ↓ at the very end steps forward again.
- A long paste folds into a marker like `[Pasted text #1 · 40 lines]` and goes out in full.
- A pasted, picked, or dropped image puts a marker like `[Image #1]` at the caret, and its thumbnail shows the same number. The model gets each image right after its marker, so you can talk about images in order, as with Claude Code's `[Image #N]`. Removing the thumbnail removes the marker, and one Backspace right after a marker removes it with its image, as in Codex. An image whose marker you edit away goes after the text.
- An image shows at once, dimmed with a spinner, while the browser shrinks it, which takes seconds for a phone photo. While a prompt's images upload, the send button spins.
- The server saves each sent image as a file in the data folder's `attachments/`, named by its content hash, and the prompt gives the agent its path right after the image. The model sees the pixels, and its tools can hand the file to a script, such as a barcode reader. Codex does the same with a [`<local_image path=…>`](https://github.com/openai/codex/issues/40595) tag next to each image, and Claude Code with an `[Image: source: …]` line. The note says the image is the one above, so the agent doesn't open the file just to look and pay for the image twice.
- The files are never cleaned up, since sessions are never deleted, and an identical image sent twice is one file. They are copies: the session keeps each image too, so deleting `attachments/` while Bica is stopped loses nothing: each session saves its images again the first time it opens.
- The transcript names the file instead of carrying the image, and the browser loads it over HTTP at `/attachment/<name>` and keeps it for good. Older images are saved the first time their session opens.

## Forks

A fork is a new session with another one's history up to a chosen reply. It runs in the same workspace, so files are shared, not rolled back. It keeps the project, agent, and voice of the original, and it is yours: it has no [parent](./orchestration.md). A bot's own session can't be renamed, forked, or archived; Start a new session in its menu replaces it instead ([bots.md](./bots.md#its-session)).

## Status

Each session in the sidebar shows its status:

- Running: the agent is working.
- Retrying: the provider failed, and Pi Durable will try again.
- Failed: the last run ended in an error or without an answer, or its work is stuck.
- Waiting for you: the agent asked a question, or a call waits for your approval ([requests.md](./requests.md)).
- Unread: finished with a reply you haven't opened.
- Idle: everything else.

The right end of a row is one muted line: a live clock while it runs, in one unit like `3m` (hover for the exact time), Waiting when it waits for you, or how long ago it last moved. The status ring before it carries the color. A failed session shows a Failed tag instead. Needs you means waiting for you, unread, or failed, in that order of urgency (`packages/shared/src/status.ts`).

A run that ends without an answer says why at the end of the transcript (`pi.live.runFailure`), such as a step that crashed Bica too often in a row, or a model that's gone. A new prompt runs again. Work is stuck when its code is gone from Bica, such as a removed extension's tool: Pi Durable can't run it, so a strip above the composer says so, and Stop ends it.

Read state lives on the server, so opening a session on the phone marks it read on the laptop too. A chime plays when a session stops, different for done, asking, and failed (`packages/client/src/sessions/alerts.ts`).

## Session actions

A session's row menu in the sidebar, ⌘K's This session group, and the ⋯ menu in the session's top bar offer the same actions, from one list in `packages/client/src/sessions/actions.tsx`: Stop, Mark as read or unread, Rename, Fork, Archive, Open in new tab, and Copy session ID. Each place leaves out what doesn't fit it: ⌘K hides actions that can't run now, and the top bar has no Open in new tab. Rename edits the title in place, in the sidebar's row or the top bar, and a double-click on a sidebar row does the same.

## Archiving

Archive takes a session out of the sidebar, where ⌘K still finds it, and unarchive brings it back, as does sending it a prompt. Nothing is deleted. The toast after archiving has an Undo button, which unarchives the same sessions; terminals closed with them stay closed, and detached child sessions stay detached. You can't archive a running session, but an agent can, and it goes once its turn ends. Archiving a parent asks which of its child sessions go with it, none by default, and detaches the rest ([orchestration](./orchestration.md)). Archiving a worktree's last open session offers to remove the worktree instead of Undo ([projects](./projects.md#worktrees)).

Sessions picked in the sidebar with ⌘ or shift click archive or unarchive together ([projects](./projects.md)). Archiving them asks nothing: running ones are skipped and the toast says how many, child sessions left out are detached, and terminals they lead close.
