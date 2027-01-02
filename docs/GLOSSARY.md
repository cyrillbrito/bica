# Glossary

One name per concept, for docs, code, comments, and the UI. It lists the terms someone could get wrong, with the words to avoid. Names come from Pi Durable where it has one, else from the word other agent tools share.

## Projects and files

**Project**: A folder you added to Bica, usually a git repo, together with its worktrees. _Avoid_: repo, codebase

**Main folder**: A project's own folder, as opposed to its worktrees. _Avoid_: root, project folder

**Worktree**: A git worktree of a project, with its own folder and branch. _Avoid_: checkout, branch (for the folder)

**Workspace**: The folder a session or terminal works in: a main folder or a worktree. _Avoid_: cwd, directory

**Chat**: A session with no project, in its own new folder. _Avoid_: scratch session

**Workspace page**: A workspace's own page, which shows a new session or an open file, diff, or commit. _Avoid_: project page

**Side panel**: The column on the right, with Changes and Files. _Avoid_: right panel, inspector

**Pin**: A file, diff, commit, artifact, or file outside every workspace kept in the sidebar, on every device. _Avoid_: bookmark, favorite, tab

**Preview**: The last such page you opened and didn't pin, in italics in the sidebar until the next one replaces it. Not the rendered view of a Markdown file. _Avoid_: temporary tab, recent file

**Not pushed**: A commit no remote branch has yet. _Avoid_: local commit, unpublished

## Sessions

**Session**: One conversation with an agent, in one workspace. _Avoid_: conversation (Pi Durable's record behind it), thread, task, chat

**Transcript**: What a session shows of its history. _Avoid_: log, history

**Prompt**: What a session is given to work on: what you send, a note, or a message. _Avoid_: input, submission (Pi Durable's words), request

**Reply**: What the agent writes back. _Avoid_: answer (yours, to a question), response

**Run**: The agent working from a prompt until it replies, stops, or fails. _Avoid_: job, task

**Turn**: One model response and the tool calls it makes. A run is one or more turns. _Avoid_: step, round

**Steer**: A prompt that joins the current run after the turn in progress. The UI says "Send now". _Avoid_: interrupt, push

**Queue**: To hold a prompt so it starts the next run. Code keeps Pi Durable's `followUp`. _Avoid_: follow-up in the UI and docs

**Status**: Running, Retrying, Failed, Waiting for you, Unread, or Idle. **Needs you** groups Waiting for you, Unread, and Failed. _Avoid_: error (for Failed), done (for Unread)

**Fork**: A new session with another one's history up to a chosen reply. _Avoid_: branch, clone

**Archive**: Hiding a finished session from the list, keeping everything. A terminal is closed instead, and a worktree removed. _Avoid_: delete, close

## Orchestration

**Parent**: The session in charge of a child session, or of a terminal its agent started. _Avoid_: owner, orchestrator, starter (the session that started one may no longer be its parent)

**Child session**: A session with a parent. _Avoid_: subagent (Bica has none hidden), worker, helper

**Detach**: Taking a child session or a terminal from its parent, so it's yours. _Avoid_: take over, unlink, release

**Watch**: A session hearing each run of one it doesn't lead. _Avoid_: subscribe, follow

**Message**: A prompt one session sends another, signed with its sender. _Avoid_: note, mail

**Note**: A prompt from Bica itself, such as that a child session finished a run. _Avoid_: alert, event

## Agents and tools

**Agent**: What a session runs as: Coding or Bot. _Avoid_: profile, persona, mode

**System prompt**: Everything the agent is told before the transcript, built from **prompt sections**. _Avoid_: instructions, prompt (alone)

**Project instructions**: The `AGENTS.md` or `CLAUDE.md` files that go into the system prompt. _Avoid_: rules, memory

**Extension**: A named bundle of tools and prompt sections that an agent picks. _Avoid_: plugin, toolset

**Code mode**: The `codemode` tool, which runs a script that calls other tools. _Avoid_: script tool

**Request**: Something a session waits on you for, shown as a card: a form or an approval. _Avoid_: prompt, elicitation, interrupt

**Form**: The card the agent puts to you with `ask`, made of one or more **questions**. _Avoid_: survey, poll

**Approval**: The yes a call to a connected app waits for before it changes something. _Avoid_: permission, confirmation

**Secret**: A key, token, or password you type into a form, which the agent can use but never sees. _Avoid_: credential, vault

**Connected app**: One of your apps, such as Gmail, that the agent reaches through Composio. Two Gmail addresses are two connected apps. _Avoid_: integration, connector (for the app), toolkit (Composio's word)

## Context

**Context**: What the model reads on the next request. _Avoid_: memory, history

**Prompt cache**: The provider's copy of the context so far, cheap to reread until it expires. _Avoid_: cache (alone, when it could mean the browser's)

**Compaction**: Replacing the older part of the context with a summary. _Avoid_: summarizing, compression

**Prune**: Clearing old tool output from the context, with no model call. The transcript keeps it. _Avoid_: clean up, trim, clear

## Bots

**Bot**: A long-lived agent you make, which gets work done through other sessions. _Avoid_: hub, assistant, coordinator

**Home**: A bot's own folder, with its instructions and memory. _Avoid_: vault, profile folder

**Bot workspace**: The folder that holds your projects, where sessions a bot starts outside a project run. _Avoid_: bot folder, home

**Memory files**: The Markdown files in a bot's home where it keeps what lasts. `MEMORY.md` is the **memory index**. _Avoid_: notes (those are Bica's), memories

**Housekeeping**: Bica pruning and compacting a bot's idle session, after a **memory save**: a run where the bot writes what matters to its files. _Avoid_: upkeep, maintenance

## Schedules

**Schedule**: A saved prompt that fires later, once or on a repeat. A **reminder** fires back into its session, and a **routine** starts a new session each run, but neither is a separate kind. _Avoid_: cron job, automation, scheduled task

## Voice

**Voice call**: Talking to a session. _Avoid_: live session, realtime session

**The voice**: GPT-Live, which listens and talks but does no work. _Avoid_: voice agent

**Handoff**: Passing work on to an agent, mostly the voice passing your words to the session. _Avoid_: request, delegation

**Dictation**: Speaking a prompt into the composer on the phone. _Avoid_: voice input, transcription

## Artifacts

**Artifact**: A self-contained HTML page an agent builds as a report. _Avoid_: canvas, document, page (alone)

**Kit**: The script an artifact includes to get its theme, Tailwind, and charts from Bica. _Avoid_: runtime, SDK

**Artifact theme**: One of the kit's looks. Not Bica's own theme. _Avoid_: skin, template

## Terminals

**Terminal**: A shell in a workspace, shared by you and the agents. Rex calls it a block. _Avoid_: console, pty

**Rex session**: The Rex session that holds one workspace's terminals. Not a Bica session. _Avoid_: session (alone)

**First command**: The command a terminal types when it opens, and again on restart. _Avoid_: startup command, script

## Models

**Provider**: Where models come from, connected by a plan sign-in or an API key. _Avoid_: vendor, backend

**Account**: One sign-in to a provider or a connected app. _Avoid_: login, credential

**Effort**: How hard a model thinks on a request. _Avoid_: thinking level (pi-ai's name), reasoning

**Via**: Where a session's model comes from, when more than one provider or account offers it, picked in the model picker. A picked account is pinned; Auto is none. _Avoid_: source, route, backend

**Fast model**: The small model that writes titles and commit messages. _Avoid_: small model, title model

**Setup**: The three steps a new user starts in. _Avoid_: onboarding, wizard, welcome (in the UI)

## Apps, telemetry, and releases

**Native app**: The Mac or iPhone app. "App" alone can mean a connected app. _Avoid_: desktop client, wrapper

**Background server**: The server the Mac app keeps running after it quits. _Avoid_: daemon, service (in the UI)

**Server picker**: The page each native app window opens on. Code calls it the launcher. _Avoid_: launcher (in the UI)

**Install id**: The random id of one data folder, which telemetry reports as. _Avoid_: user id, device id

**Relay**: The server's route that forwards the browser's telemetry to PostHog. _Avoid_: proxy

**Replay**: A screen recording with all text hidden. The setting says "Screen recordings". _Avoid_: session recording

**Release**: A published GitHub Release. In telemetry, `release` means the commit a build came from.
