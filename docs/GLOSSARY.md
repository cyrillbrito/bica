# Glossary

One name per concept, for docs, code, comments, and UI labels. Avoid the words under _Avoid_. Names come from Pi Durable where it has one, else from the word other agent tools share (Claude Code, Codex, opencode). Each group links the doc that explains it.

## Projects

[projects.md](./projects.md)

**Project**: A folder you added to Bica for agents to work in, usually a git repo, together with its worktrees. _Avoid_: repo, codebase

**Main folder**: A project's own folder, as opposed to its worktrees. Git calls it the main worktree. _Avoid_: project folder, root

**Worktree**: A git worktree of a project: its own folder and branch, usually one per feature. _Avoid_: checkout, branch (for the folder)

**Workspace**: The folder a session or terminal works in: a project's main folder or one of its worktrees, as in Conductor. _Avoid_: folder, cwd, directory, working directory

**Remove a worktree**: Deleting a worktree's folder and local branch, archiving its sessions, and closing its terminals. _Avoid_: clean up, delete

**Chat**: A session with no project, in its own new folder. _Avoid_: scratch session

## Sessions

[sessions.md](./sessions.md)

**Session**: One conversation with an agent, in one workspace. _Avoid_: conversation (Pi Durable's record behind it), thread (Codex's word for it), task, chat (a session with no project)

**Transcript**: What a session shows of its history: prompts, replies, thinking, tool calls, and markers. _Avoid_: log, history, chat

**Prompt**: What a session is given to work on: what you send from the composer, a note, or a message. _Avoid_: input, submission (Pi Durable's words for it), request

**Sender**: Who a prompt is from: you, Bica, or another session. It is stored with the prompt. _Avoid_: author, source

**Attachment**: An image sent with a prompt, saved on the dev machine so the agent's tools can open it. The UI calls it an image. _Avoid_: upload, paste

**Reply**: What the agent writes back. Its last reply in a run is what other sessions read of it. _Avoid_: answer (that is yours, to a question), response

**Run**: The agent working from a prompt until it replies, stops, or fails, as in Pi Durable. _Avoid_: job, task

**Turn**: One model response and the tool calls it makes, as in Pi Durable. A run is one or more turns. _Avoid_: step, round

**Steer**: A prompt that joins the current run after the turn in progress, as in Pi Durable. The UI says "Send now". _Avoid_: interrupt, push

**Queue**: To hold a prompt while a run works, so it starts the next run. Pi Durable calls it a follow-up, so code keeps `followUp`. The queue holds queued prompts and steers not yet taken. _Avoid_: follow-up in the UI and docs

**Fork**: A new session with another session's history up to a chosen reply. _Avoid_: branch, clone

**Status**: Where a session stands: Running, Retrying, Failed, Waiting for you, Unread, or Idle. Needs you groups Waiting for you, Unread, and Failed. _Avoid_: error (for Failed), done (for Unread)

**Archive**: Hiding a finished session from the list, keeping everything. _Avoid_: delete, close

## Orchestration

[orchestration.md](./orchestration.md)

**Orchestration**: Sessions working with other sessions: starting, reading, messaging, and hearing of each other's runs. _Avoid_: delegation, multi-agent

**Parent**: The session in charge of a child session, or of a terminal its agent started. It hears each run the child ends. A session gets one only when another starts it, and loses it for good when detached. _Avoid_: starter (the session that started it may not be its parent), owner, orchestrator

**Child session**: A session with a parent. "Child" for short once the context is clear. _Avoid_: worker, subagent (Bica has none hidden), helper

**In charge**: Who leads a session: its parent while it has one, and you otherwise. _Avoid_: driver, owner, handoff (that is the voice's)

**Detach**: Taking a child session or a terminal from its parent, so it's yours. A session started detached never had a parent. _Avoid_: take over, unlink, release

**Watch**: A session following one it doesn't lead, hearing each run it ends. _Avoid_: subscribe, follow, notify

**Message**: A prompt one session sends another with `session_send`, signed with the sender. _Avoid_: note (that is Bica's), mail

**Note**: A prompt from Bica itself, such as a child session's finished run or that you detached a session. _Avoid_: alert, event

## Agents

[agents.md](./agents.md), [system-prompt.md](./system-prompt.md)

**Agent**: What a session runs as: its system prompt, model, effort, extensions, and skills, as in Pi Durable. Coding, Bot, or Dream. _Avoid_: profile, persona, mode

**System prompt**: Everything the agent is told before the transcript, built from prompt sections. _Avoid_: instructions (that is the `AGENTS.md` files), prompt (that is what a session works on)

**Prompt section**: One named part of the system prompt, as in Pi Durable. _Avoid_: block

**Project instructions**: The `AGENTS.md` or `CLAUDE.md` files that go into the system prompt. _Avoid_: rules, memory (that is the memory files)

**Extension**: A named bundle of tools and prompt sections that an agent picks, as in Pi Durable. _Avoid_: tool pack, plugin, toolset

**Skill**: An Agent Skills folder whose name and description go into the system prompt, read when it fits.

## Tools

[tools.md](./tools.md)

**Code mode**: The `codemode` tool, which runs a short script that calls the other tools, as in Pi Durable and Cloudflare. _Avoid_: script tool

**Request**: Something a session waits on you for, shown as a card: a form or an approval. Your answer comes back as a prompt. _Avoid_: prompt, elicitation, interrupt

**Form**: The card an agent puts to you with `ask`, one kind of request: one or more questions, posted to stay open while the agent carries on, or waiting with its turn ended. _Avoid_: elicitation, survey

**Question**: One field of a form: a choice, text, or a secret. You answer it. _Avoid_: prompt, poll

**Secret**: An API key, token, or password you type into a form's secret field. Bica saves it under an environment variable for the agent's commands, and the agent never sees its value. _Avoid_: credential, vault, env var

**Session tools**: The tools that list, start, read, message, stop, and archive other sessions. _Avoid_: subagent tools

**Connected app**: One of your apps, such as Gmail, that the agent reaches through Composio. Composio calls it a connected account of a toolkit, and code keeps those words where it talks to Composio. Two Gmail addresses are two connected apps. _Avoid_: connector (alone, for the app), integration, toolkit in the UI

**Tools section**: The part of Settings with web access, connected apps, and MCP servers. _Avoid_: Connections, integrations

**Approval**: The yes a call to a connected app waits for before it creates, updates, or deletes something. One kind of request. _Avoid_: permission, confirmation, elicitation (Composio's word for the request)

## Context

[context-usage.md](./context-usage.md)

**Context**: What the model reads on the next request: the system prompt, tools, and the transcript since the last compaction, after pruning. _Avoid_: memory (that is the memory files), history

**Context window**: How much context a model can read at once. _Avoid_: context size, token limit

**Context chip**: The chip under a session's composer that shows how full the context window is, with Compact and Prune in its menu. _Avoid_: context meter

**Prompt cache**: The provider's copy of the context so far, cheap to reread while it is warm, gone once it expires. _Avoid_: cache (alone, when it could mean the browser's)

**Compaction**: Summarizing the older part of the context into one summary the model reads instead. _Avoid_: summarizing, compression, condensing

**Prune**: Clearing old tool output from the context without a model call, as opencode does. The transcript keeps it. _Avoid_: clean up, trim, clear (Claude Code's `/clear` starts over)

## Bots

[bots.md](./bots.md)

**Bot**: A long-lived agent you make, with a name, color, home, and workspace. It gets work done through other sessions. _Avoid_: hub, assistant, persona, coordinator

**The bot's session**: The one session a bot runs in. The UI says the bot's name. _Avoid_: bot chat (a chat is a session with no project)

**Home**: A bot's own folder, with its files and memory files. _Avoid_: vault, profile folder

**Bot workspace**: The folder holding your projects, picked for a bot, where sessions it starts outside a project run. _Avoid_: bot folder, home (that is its own folder)

**Soul**: A bot's `SOUL.md`: how it talks, its opinions and boundaries. _Avoid_: persona, personality

**Watching strip**: The list above a bot's session of the open sessions it hears from. _Avoid_: board, dashboard, inbox

**Open work**: The list at the top of a bot's `MEMORY.md`, one line per open session and whose move it is. _Avoid_: board, threads

**Long-lived session**: A bot's session, which housekeeping keeps small. _Avoid_: persistent session

**Housekeeping**: What Bica does to a long-lived session while idle: pruning, a memory save, and compaction, as OpenClaw names it. _Avoid_: upkeep, tending, maintenance

**Memory files**: Markdown files in a bot's home, where it keeps what lasts. _Avoid_: notes (that is Bica's), memories

**Memory index**: The `MEMORY.md` in a bot's home, loaded into its system prompt. _Avoid_: profile, memory doc

**Memory save**: A run before housekeeping compacts, where the agent writes to its memory files. OpenClaw calls it a memory flush. _Avoid_: memory dump

## Dreams

[dreams.md](./dreams.md)

**Dream**: Bica's nightly pass over the recent sessions of a project, a bot, or you, to improve what agents are given. Dreaming is having them on. _Avoid_: reflection, consolidation, retro, night run

**Digest**: The Markdown file of what was said in a dream's sessions, its main evidence. _Avoid_: summary, transcript dump

**Dream log**: The short file each dream writes: its changes, verdicts on earlier ones, and what it held back. _Avoid_: diary, journal, report (that is its reply)

**Proposal**: One change a project's dream or your dream suggests, which you apply or dismiss on the Dreams page. _Avoid_: suggestion, dream commit, dream branch

**Verdict**: What a dream log says became of an earlier change: worked, failed, too far, or unknown. _Avoid_: score, grade

## Schedules

[schedules.md](./schedules.md)

**Schedule**: A saved prompt that fires later, once or on a repeat, back into its session or as a new session each run. _Avoid_: cron job, automation, scheduled task, night run

**Reminder**: A schedule that fires back into the session that made it. Not a separate kind. _Avoid_: alarm, alert

**Routine**: A repeating schedule that starts a new session each run. Not a separate kind. _Avoid_: job, workflow

## Voice

[voice.md](./voice.md)

**Voice call**: Talking to a session through the voice, in the composer's place. _Avoid_: live session, realtime session

**Call pill**: The call in the top bar of other pages, to go back to it, mute, or end it. _Avoid_: voice mode, floating call

**The voice**: GPT-Live, which listens, talks, and decides when something needs the agent. It does no work. _Avoid_: voice agent

**Handoff**: Passing work on to an agent, as OpenAI's Agents SDK names it: the voice passing your words to the session, or a session starting a child session. _Avoid_: hand-off, request, delegation

**Sharing**: Showing the screen, or a phone's camera, in a voice call. The newest frame goes to the agent with the next handoff. _Avoid_: screen share (it may be the camera), video, stream

**Dictation**: Recording speech on the phone and writing its text into the composer. _Avoid_: voice input, transcription (that is the service behind it)

## Files and Git

[files.md](./files.md), [git.md](./git.md)

**Workspace page**: A workspace's own page: a new session there, or a file or diff full size. _Avoid_: project page, overview

**Side panel**: The column on the right, with the open workspace's Changes and Files tabs. _Avoid_: right panel, inspector

**Sidebar**: The column on the left, listing bots, projects, workspaces, and what's in them. _Avoid_: left panel, nav

**Preview**: The file, diff, or commit open and not pinned, in italics in the sidebar until the page moves on. Not the rendered view of a Markdown file. _Avoid_: temporary tab, recent file

**Pin**: A file, diff, or commit kept in the sidebar under its workspace, on every device. _Avoid_: kept file, bookmark, tab

**Not pushed**: A commit no remote branch has yet. _Avoid_: local commit, unpublished

## Artifacts

[artifacts.md](./artifacts.md)

**Artifact**: A self-contained HTML page an agent builds as a report, belonging to no project or session. _Avoid_: report (the kind of page, not the thing), canvas, page (alone), document

**Kit**: The one script an artifact includes to get its theme, Tailwind, and ECharts from Bica. _Avoid_: runtime, SDK, framework

**Artifact theme**: One of the kit's looks, such as Paper, with a light and dark side. Not Bica's own theme. _Avoid_: skin, style, template

**Export**: Downloading an artifact as one file that works offline. _Avoid_: bake, publish, share

## Terminals

[terminals.md](./terminals.md)

**Terminal**: A shell in a workspace that you and the agents share, run by Rex, which calls it a block. _Avoid_: console, pty, block (outside Rex's own API)

**Rex**: The terminal multiplexer whose server runs every terminal, so they outlive Bica. _Avoid_: the multiplexer, the terminal server

**Rex session**: The Rex session holding one workspace's terminals. Not a Bica session. _Avoid_: session alone

**First command**: The command a terminal types when it opens, and again on restart. _Avoid_: startup command, script

## Models

[models.md](./models.md)

**Provider**: Where models come from, connected by a plan sign-in or an API key, as in pi-ai. _Avoid_: vendor, backend

**Account**: One sign-in to a provider or a connected app. A plan can have several, taking turns. _Avoid_: login, credential

**Effort**: How hard a model thinks on a request, as Anthropic and OpenAI name it. _Avoid_: thinking level (pi-ai's name), reasoning

**Default model**, **fast model**: The model that starts new sessions, and the one that writes titles and commit messages. _Avoid_: small model, title model

## Command palette

[command-palette.md](./command-palette.md)

**Command palette**: The ⌘K search box for going anywhere and doing anything, as in VS Code and Linear. _Avoid_: launcher, quick open

**Action**: Something the command palette can do, as opposed to a place it can go.

**Second page**: The list an action ending in "…" opens inside the palette. _Avoid_: submenu

## Native apps

[native.md](./native.md)

**Native app**: The Mac or iPhone app, a Tauri shell that loads Bica from a server. _Avoid_: desktop client, wrapper; "app" alone means a connected app

**Background server**: The server the Mac app keeps running after it quits. The picker calls it Keep running when I quit, and the other choice Only while the app is open. _Avoid_: daemon, service (in the UI)

**Server picker**: The page each app window opens on, to choose a saved server or run one on this Mac. _Avoid_: launcher (in the UI), connect screen

## Telemetry

[telemetry.md](./telemetry.md)

**Telemetry**: The usage data, errors, and screen recordings Bica sends to PostHog while it's on. _Avoid_: analytics, tracking, metrics

**Install id**: The random id of one data folder, which its server and browsers report as. _Avoid_: user id, device id, machine id

**Relay**: The server's `/relay` route, which forwards the browser's PostHog traffic so nothing in the browser talks to PostHog. _Avoid_: proxy (that is Vite's dev forwarding)

**Replay**: A screen recording of the app with all text hidden. The setting says "Screen recordings". _Avoid_: session recording (a session is an agent conversation)

**Release**: A published GitHub Release with the Mac app and the binaries ([releasing.md](./releasing.md)). Telemetry's `release` property means the commit a build came from. _Avoid_: version, for the commit
