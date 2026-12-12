# Terminals

A terminal is a shell in a workspace that you and the agents share, for commands and long-running processes such as dev servers. [Rex](https://www.superlogical.com/rex), a terminal multiplexer, runs every terminal. Bica shows them, lets agents drive them, and keeps a few facts of its own. Because Rex's server owns the shells, they keep running when Bica restarts.

```mermaid
flowchart TD
  B["Browser and phone"] -- "Bica's socket" --> S["Bica server"]
  S -- "calls, events, output" --> R["Rex server"]
  A["Rex app, rex CLI"] --> R
  R --> P["Shells"]
```

## Rex

Rex has to run on the dev machine, and Bica never installs or starts it ([running.md](./running.md#rex-for-terminals)). Without Rex the rest of Bica works. New terminal hides, a terminal's page says Rex isn't running, and the agent's terminal tools return the same message. Once Rex starts, Bica finds it within seconds and shows the terminals again.

Each workspace ([projects.md](./projects.md)) has one Rex session, labelled with the workspace's path, with `~` for home. Bica finds a workspace's terminals by that label and stores no mapping. So every terminal in that Rex session belongs to the workspace, whoever opened it: Bica, an agent's `rex run`, or you in the Rex app. Every Bica server on the machine sees the same terminals. Removing a worktree destroys its Rex session.

Bica stores only what Rex doesn't know, keyed by Rex block id in `terminals.json`: the first command, the session that started a terminal, and its parent.

Browsers never talk to Rex. The Bica server streams each terminal's output to the tabs that show it, and draws the screen so far first. A line printed at the moment Bica reads the screen can show twice.

## What you see

- The sidebar lists a workspace's terminals above its sessions.
- A terminal is a normal login shell. It can type a first command, such as `bun run dev`, and anyone can press Ctrl-C and run something else.
- Restart, in the page's ⋯ menu, opens a fresh shell with a new id and types the first command again. Close, in the same menu, ends the shell in Rex, which ends what runs in it, as closing a terminal window does.
- When the shell exits, a terminal Bica opened keeps its output and exit code until you close it.
- The top bar shows its workspace, a tag once it has exited, and the ports its programs listen on. Each port opens on the host you reached Bica on.
- On a phone, a key bar adds Esc, Tab, Ctrl-C, and the arrows.
- Any number of tabs can show one terminal and join late. Every tab shares one size, set by the last tab that resized. They draw it with [ghostty-web](https://github.com/coder/ghostty-web), Ghostty compiled to WebAssembly, with a Nerd Font for the icons that prompts and tools such as `eza` print.

A terminal counts as running a command while the shell's foreground process is something other than the shell. Rex checks about once a second, so a very short command may never show as running. Bica doesn't know the exit code of a command run inside the shell.

## Agents

Agents get four tools, shaped after Codex's and Claude Code's background shells. They do what only Bica can: wake an idle agent, end a wait when a message arrives, tie a terminal to its session, and pick the workspace's Rex session.

- `terminal_start` opens a shell, maybe with a first command. Starting the same name again replaces it, so a restarted dev server leaves no dead terminal behind.
- `terminal_read` returns the latest output and whether a command runs. It can wait first, so agents wait for a build or a test run here, not with `sleep` in bash. The wait ends early when the command ends for any reason, when a given text such as a server's ready line appears, or when a message arrives for the agent.
- `terminal_send` types into it, optionally pressing Ctrl-C first.
- `terminal_stop` closes it.

With `notify`, the agent gets a note when the command finishes, even if it is idle by then. A dev server rarely finishes, so its note usually means it crashed. Stopping on purpose sends no note, whether by `terminal_send` with Ctrl-C, a restart, or a close. Notes wait in memory, so a Bica restart drops them.

An agent's bash has `REX_SESSION` set to its workspace's Rex session and the `rex` CLI on its PATH, so a `rex run` lands in the workspace and shows in the sidebar with no parent. `REX_BLOCK` is empty, since that bash runs in no Rex pane. The prompt sends the rest of Rex, such as splits, other hosts, and port forwards, to the CLI.

Bica ships no Rex skill. `rex skill setup` installs one in your home that matches the installed CLI, and Bica lists it like any other ([system-prompt.md](./system-prompt.md#skills)).

## Parent and Detach

A terminal an agent starts has that session as its parent, following the same rules as a [child session](./orchestration.md):

- A "Parent in charge" strip under the terminal's top bar links to the parent. Detach there makes the terminal yours for good.
- Archiving the parent closes the terminals it leads. The archive dialog lists the ones still running a command, checked, and unchecking one detaches it so it stays open. Terminals idle at their prompt, or exited, close without asking.
- Once detached, the agent that started it can't type into it or close it unless you tell it to (`user_asked`), and hears nothing more from it.

Terminals you open, and ones opened outside Bica's tools, have no parent. A terminal is closed, not archived, since its process is gone and there is nothing to bring back.

A [bot](./bots.md) has the same tools, but its prompt has it only read terminals, since anything that keeps running belongs in a session.

## Sources

- Rex's API, which the Rex server serves at `GET /llms.txt` on its socket.
- Zed's [tasks](https://zed.dev/docs/tasks): rerunning a task reuses its place.
- Conductor's [run script](https://docs.conductor.build/core/scripts) kills the old run before starting the new one.
- [Nerd Fonts](https://www.nerdfonts.com/) for the icon glyphs.
