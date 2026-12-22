# Terminals

A terminal is a shell in a workspace that you and the agents share, for commands and for things that keep running, such as dev servers. [Rex](https://www.superlogical.com/rex), a terminal multiplexer, runs them all. Because Rex owns the shells, they keep running when Bica restarts.

```mermaid
flowchart TD
  B["Browser and phone"] -- "Bica's socket" --> S["Bica server"]
  S --> R["Rex server"]
  A["Rex app, rex CLI"] --> R
  R --> P["Shells"]
```

Bica never installs or starts Rex. Without it, everything but terminals works, and once Rex starts, Bica finds it within seconds.

Each workspace has one Rex session, labelled with the workspace's path. Every terminal in it belongs to that workspace, whoever opened it: Bica, an agent, or you in the Rex app. So a terminal opened in one place shows in the others.

## Using one

A terminal is a normal login shell, and can start with a first command, such as `bun run dev`. You can press Ctrl-C and run something else at any time.

- Restart opens a fresh shell and runs the first command again. Close ends the shell and what runs in it.
- The top bar links the ports its programs listen on.
- On a phone, a key bar adds Esc, Tab, Ctrl-C, and the arrows.

## How agents use them

Agents have four tools: `terminal_start`, `terminal_read`, `terminal_send`, and `terminal_stop`. They start anything that keeps running here instead of in the background of a `bash` call, so you can see it and type into it.

- Starting the same name again replaces the terminal, so a restarted dev server leaves no dead one behind.
- Reading can wait for a command to end or for some text to appear. A message to the session ends the wait.
- An agent can ask for a note when a command finishes. These notes live in memory, so a Bica restart drops them.

An agent's `bash` can also use the `rex` CLI, for splits and other things the tools don't cover. It acts on the workspace's own Rex session. A [bot](./bots.md) only reads terminals, since anything that keeps running belongs in a session.

## Parent and Detach

A terminal an agent starts has that session as its parent, like a [child session](./orchestration.md). Archiving the parent closes it, and asks first if it still runs a command. Detach makes it yours: it then stays open, and the agent can't type into it or close it unless you tell it to. Terminals you open have no parent.

## Sources

- Codex's and Claude Code's background shells, for the shape of the tools.
- Zed's [tasks](https://zed.dev/docs/tasks) and Conductor's [run script](https://docs.conductor.build/core/scripts): running something again takes the place of the last run.
