# Projects and workspaces

A project is a folder on the dev machine you want agents to work in, usually a git repo. A workspace is the exact folder a session runs in: the project's main folder or one of its git worktrees. Worktrees let parallel agents work without touching each other's files.

```
Project  bica
├─ main folder        ← sessions: "fix sidebar", "hi"
├─ worktree: projects ← sessions: "add project picker"
└─ worktree: diffs    ← sessions: "changes panel"
```

## Managing projects

- Add project, the + beside the sidebar's Projects heading or in ⌘K, opens a folder browser on the dev machine, with git repos marked.
- The [setup](./setup.md) also suggests recent repos and can make a new project.
- Edit project, in a project's menu or on its name, renames it. The folder stays where it is.
- Remove project, in the same menu, asks first, then archives its open sessions and closes its terminals. Its folder and worktrees stay on disk. It refuses while a session runs. Adding the folder again makes a new project.
- Chats and bot workspaces can't be removed.

## Where a session starts

Under the home page's composer, the project menu lists projects, last used first, then a new chat and adding a project. Beside it, the workspace picker offers Main folder, existing worktrees, and New worktree.

Each visit starts on Main folder. To continue in an existing worktree, click its line in the sidebar, or use ⌘K's New session in….

## Worktrees

Git is the source of truth, so worktrees made in a terminal show up too.

- New worktree makes one per session. The session's name becomes the branch and a folder next to the project's.
- The branch starts from the freshly fetched default branch. When origin needs a sign-in or doesn't answer in time, it starts from the last fetched copy, and a toast says why.
- A new worktree gets the main folder's gitignored files, such as `.env` and `node_modules`, so it runs without an install. They are copy-on-write clones, so they share disk space and take seconds. Where the disk can't clone (anything but APFS, btrfs, or XFS), nothing is copied. A Python `.venv` is skipped, since a copy still points at the main folder.
- There are no setup scripts. The agent runs an install itself when it needs one.

Removing a worktree deletes its folder and local branch, archives its sessions, and closes its terminals. It asks first when that would lose uncommitted files or unmerged commits; a squash-merged pull request counts as merged. Three things offer it:

- Remove worktree, in the worktree's menu.
- A button on a worktree whose pull request merged or closed.
- The toast after archiving a worktree's last open session.

Every hour, Bica also removes finished worktrees silently:

- One whose pull request merged and that sat idle for a day.
- One unused for a week whose commits are all in the default branch. Use means a session there, or a commit, checkout, or reset.
- Uncommitted files, a running session, or the lost-work check keep it.
- Its sessions go to Archived with the branch and pull request noted.
- Only worktrees in Bica's sibling folders, like `shop-sidebar`, are touched, since other tools' worktrees can hold ignored files they need.

## Chats

A chat is a session with no project. Each starts in a new empty folder in `~/.bica/chats` with its own git repo, so the agent can still write files. Chats are listed last in the sidebar.

## Pull requests

Each branch shows its pull request's number and state, and a click opens it on GitHub. Bica asks the GitHub CLI (`gh`) for your own pull requests and matches them by branch. Without `gh`, nothing shows.

## The sidebar

The sidebar starts with your [bots](./bots.md), then groups sessions by project and workspace. Each workspace lists its terminals above its sessions. How it shows on each screen is in [layout.md](./layout.md).

- A workspace's header opens its workspace page: a new session there, with its changes and files in the side panel ([files.md](./files.md)). It stays highlighted while a file, diff, or commit is open there.
- A project with only its main folder lists sessions right under its name, as Chats do. Otherwise each branch gets its own line, with its terminals and sessions below.
- Levels differ by type more than indent: the project name is semibold, a branch small and muted, and sessions and terminals in full colour, each session with its status ring.
- A project starts folded and opens while you're in one of its sessions, terminals, or workspace pages. Folded, a dot shows a session that needs you (blue) or runs (green).
- A branch says "detached" when its HEAD is, and "folder removed" when its folder is gone but sessions remain.
- Archived sessions leave the tree. An open project ends in an Archived row with their count, which unfolds them newest first, ten at a time. Each has Unarchive in its menu, and ⌘K finds them too.
- ⌘ click picks several sessions and shift click a range, open or archived but not both. A bar above the account card then counts them, with Archive and Unarchive ([archiving](./sessions.md#archiving)). Esc or a plain click clears the pick.

## Safety

The folder browser can list any folder the server can read. That is fine only because Bica is reached from localhost or a private network.

## Sources

- Conductor searches workspaces by branch, repo, or PR number: https://www.conductor.build/changelog/0.26.0-search-workspaces-view-files-from-chat
- Superset's branch picker puts an Open action on rows that already have a worktree: https://github.com/superset-sh/superset/pull/3397
- Worktrunk's `copy-ignored` clones gitignored files into new worktrees: https://worktrunk.dev/step/. Conductor and Codex copy only listed ones, through `.worktreeinclude`: https://www.conductor.build/docs/reference/files-to-copy
- Claude Code's desktop archive deletes the worktree with no check, the bug the archive offer avoids: https://github.com/anthropics/claude-code/issues/56639
- T3 Code's storage cleanup removes worktrees on merge, after days unused, or once unchanged, and keeps ones with uncommitted work: https://github.com/pingdotgg/t3code/blob/main/apps/server/src/storageCleanup.ts
