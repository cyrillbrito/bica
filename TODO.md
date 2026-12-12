# To do

The one list of work still to do on Bica. Release is what ships before the next release, Next is approved work, and Ideas are not approved yet. Delete an item once it's done: git keeps the history. An item with more to say links to its exploration in `docs/explorations/`.

## Release

- A new look after BoardUI, built up in `packages/ui`. Its basics exist and are measured against BoardUI's real components by `packages/ui-lab`'s parity suite. Left to do: the complex components (combobox, command palette, date pickers, tables, trees), the BoardUI basics it lacks (avatar, skeleton, button group, link button, status dot, meter), and moving the app onto it. Two branches on GitHub hold earlier trials: `boardui-solid-port-prototype` ports its free components to Solid 2 (`prototypes/boardui-solid/README.md` there), and `monorepo-react-client` mocks every screen in React with them.
- The home page at bica.sh reworked for the release.
- The user docs at bica.sh brought up to date with what Bica does now. See [website.md](docs/website.md).

## Next

- Quick edits in Pierre's edit mode.
- Opening pull requests, and comparing a worktree against its branch base. See [work-lifecycle.md](docs/explorations/work-lifecycle.md).
- A file mode in the command palette: `/` searches the workspace's files, and ⌘P opens straight into it.
- A file watcher instead of polling.
- A per-project switch for dreaming.
- Push notifications in the native apps.
- Live data in artifacts, and clicks inside one that send a prompt. See [artifacts.md](docs/explorations/artifacts.md).

## Ideas

- Opening, switching, and reconnecting faster on the phone. See [fast-loading.md](docs/explorations/fast-loading.md).
- Cards and forms in the middle of a reply. See [rich-replies.md](docs/explorations/rich-replies.md).
- Bot memory: search over past sessions, and a capped core with a fill gauge. See [agent-memory.md](docs/explorations/agent-memory.md).
- Bots that wake on events, send notifications, and get finer limits on connected apps. See [bots.md](docs/explorations/bots.md).
- A token for the socket, so the network isn't the only lock. See [self-hosted-auth.md](docs/explorations/self-hosted-auth.md).
- Showing a session's progress, such as agent to-do lists. See [session-progress.md](docs/explorations/session-progress.md).
- Editor color themes. See [themes.md](docs/explorations/themes.md).
- What the side panel next to a session belongs to. See [ui-hierarchy.md](docs/explorations/ui-hierarchy.md).
- What's left from OpenAI's GPT-Live and Codex voice for calls and bots. See [voice-and-bots.md](docs/explorations/voice-and-bots.md).
- A bot viewer: a canvas of widgets the bot arranges, tying its voice call, its own work, and the sessions it started together. See [agent-ui.md](docs/explorations/agent-ui.md).
