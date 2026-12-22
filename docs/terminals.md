# Terminals

A terminal is a shell in a workspace that you and the agents share, for commands and long-running processes such as dev servers. [Rex](https://www.superlogical.com/rex), a terminal multiplexer, runs every terminal. Bica shows them and lets agents drive them. Rex's server owns the shells, so they keep running when Bica restarts.

```mermaid
flowchart TD
  B["Browser and phone"] -- "Bica's socket" --> S["Bica server"]
  S -- "calls, events, output" --> R["Rex server"]
  A["Rex app, rex CLI"] --> R
  R --> P["Shells"]
```

## Rex

Rex has to run on the dev machine, and Bica never installs or starts it ([running.md](./running.md#rex-for-terminals)). Without Rex the rest of Bica works: New terminal hides, and terminal pages and tools say Rex isn't running. Once Rex starts, Bica finds it within seconds.

- Each workspace ([projects.md](./projects.md)) has one Rex session, labelled with the workspace's path. Bica finds terminals by that label and stores no mapping.
- So every terminal in that Rex session belongs to the workspace, whoever opened it: Bica, an agent's `rex run`, or you in the Rex app. Every Bica server on the machine sees the same terminals.
- Removing a worktree destroys its Rex session.
- Bica stores only what Rex doesn't know, in `terminals.json`: the first command, the session that started a terminal, and its parent.
- Browsers never talk to Rex. The Bica server streams output to the tabs that show a terminal, screen so far first.

## What you see

- The sidebar lists a workspace's terminals above its sessions.
- A terminal is a normal login shell. It can type a first command, such as `bun run dev`, and anyone can press Ctrl-C and run something else.
- Restart, in the page's ⋯ menu, opens a fresh shell and types the first command again. Close ends the shell and what runs in it.
- When the shell exits, a terminal Bica opened keeps its output and exit code until you close it.
- The top bar shows the workspace, a tag once it has exited, and the ports its programs listen on. Each port opens on the host you reached Bica on.
- On a phone, a key bar adds Esc, Tab, Ctrl-C, and the arrows.
- Any number of tabs can show one terminal. They share one size, set by the last tab that resized. They draw with [ghostty-web](https://github.com/coder/ghostty-web) and a Nerd Font for prompt icons.

A terminal counts as running a command while the shell's foreground process isn't the shell. Rex checks about once a second, so a very short command may never show as running.

## Agents

Agents get four tools, shaped after Codex's and Claude Code's background shells:

- `terminal_start` opens a shell, maybe with a first command. Starting the same name again replaces it, so a restarted dev server leaves no dead terminal.
- `terminal_read` returns the latest output and whether a command runs. It can wait first, so agents wait for builds here, not with `sleep`. The wait ends early when the command ends, a given text appears, or a message is waiting.
- `terminal_send` types into it, optionally pressing Ctrl-C first.
- `terminal_stop` closes it.

With `notify`, the agent gets a note when the command finishes, even if idle. Stopping on purpose sends no note. Notes live in memory, so a Bica restart drops them.

An agent's bash has `REX_SESSION` set to its workspace's Rex session and the `rex` CLI on its PATH, so a `rex run` shows in the sidebar with no parent. `REX_BLOCK` is empty, since that bash runs in no Rex pane. The prompt sends the rest of Rex, such as splits and port forwards, to the CLI.

Bica ships no Rex skill. `rex skill setup` installs one in your home, and Bica lists it like any other ([system-prompt.md](./system-prompt.md#skills)).

A [bot](./bots.md) has the same tools, but its prompt has it only read terminals, since anything that keeps running belongs in a session.

## Parent and Detach

A terminal an agent starts has that session as its parent, as a [child session](./orchestration.md) does:

- A "Parent in charge" strip under the top bar links to the parent. Detach there makes the terminal yours for good.
- Archiving the parent closes the terminals it leads. The archive dialog lists the ones still running a command, checked; unchecking one detaches it. Idle or exited terminals close without asking.
- Once detached, the agent can't type into it or close it unless you tell it to (`user_asked`), and hears nothing more from it.

Terminals you open, and ones opened outside Bica's tools, have no parent. A terminal is closed, never archived, since its process is gone.

## Sources

- Rex's API, served at `GET /llms.txt` on its socket.
- Zed's [tasks](https://zed.dev/docs/tasks): rerunning a task reuses its place.
- Conductor's [run script](https://docs.conductor.build/core/scripts) kills the old run before starting the new one.
- [Nerd Fonts](https://www.nerdfonts.com/) for the icon glyphs.
