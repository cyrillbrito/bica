# To do

The one list of work still to do on Bica. Release is what ships before the next release, Next is approved work, and Ideas are not approved yet. Delete an item once it's done: git keeps the history. An item with more to say links to its exploration in `docs/explorations/`.

## Release

- The home page at bica.sh reworked for the release.
- The user docs at bica.sh brought up to date with what Bica does now. See [website.md](docs/website.md).

## Next

- Quick edits in Pierre's edit mode.
- Opening pull requests, and comparing a worktree against its branch base. See [work-lifecycle.md](docs/explorations/work-lifecycle.md).
- A file mode in the command palette: `/` searches the workspace's files, and ⌘P opens straight into it.
- A file watcher instead of polling.
- Push notifications in the native apps.

## Ideas

- What `packages/ui` still lacks: the complex components (combobox, command palette, date pickers, tables, trees) and some BoardUI basics (avatar, skeleton, button group, link button, status dot, meter).
- What the sidebar had before its rework and lacks now: dragging projects to reorder them (the server's `project.reorder` still exists), and a branch's leading ticket key as a tag that opens the ticket.
- A script for the home page's screenshots in `packages/site/src/assets/home/`, like `screens.sh` for the docs' ones: the review shot is 1280×600 with the sidebar hidden, and the sidebar shot a crop of the hero.
- Opening, switching, and reconnecting faster on the phone: draw the newest messages first, and send only what changed on a reconnect.
- Bot memory: search over past sessions, and a fill gauge on the memory files. See [agent-memory.md](docs/explorations/agent-memory.md).
- Bots that wake on events in connected apps, and a deny list for single tools of an app.
- A token for the socket, so the network isn't the only lock. See [self-hosted-auth.md](docs/explorations/self-hosted-auth.md).
- A line in the sidebar row saying what a running session does now, from its latest tool call.
- Editor color themes, from the VS Code themes that ship with Pierre.
- The side panel's header naming the workspace it shows, since several sessions can share one.
- Moving a voice call from one session to another.
- One view of everything a bot runs, waits on, and made, next to its voice call.
- Live data in artifacts, so a dashboard shows the numbers as they are when you open it.
- Cards for a comparison or a choice in the middle of a reply.
