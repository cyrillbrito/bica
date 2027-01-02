# Projects and workspaces

A project is a folder on the dev machine that you want agents to work in, usually a git repo. A workspace is the exact folder a session runs in: the project's main folder, or one of its git worktrees. Worktrees let agents work side by side without touching each other's files.

```
Project  shop
├─ main folder        ← sessions: "fix sidebar", "hi"
├─ worktree: search   ← sessions: "add product search"
└─ worktree: checkout ← sessions: "checkout form"
```

Add project, in the sidebar or ⌘K, picks a folder on the dev machine. The [setup](./setup.md) also suggests recent repos and can make a new one. Removing one archives its sessions, closes its terminals, and deletes the schedules that start sessions in it, but leaves its folder and worktrees on disk.

## Where a session starts

Below the home page's composer, one menu picks the project and another the workspace: the main folder, an existing worktree, or a new one. Each visit starts back on the main folder, so a worktree is always a choice for one session. To go on in an existing worktree, open it from the sidebar.

## New worktrees

New worktree takes its branch and folder name from the session. The folder sits next to the project's own, like `shop-search`.

- The branch starts from the freshly fetched default branch, or from your local one when that is ahead. If the fetch fails, it starts from the last copy, and a toast says why. Without a remote, it starts from what the main folder has checked out.
- A project with no commits gets an empty first one, so its branches can merge later. Its files stay uncommitted, so they aren't in the worktree.
- Gitignored files, such as `.env` and `node_modules`, come along as copy-on-write clones, so the worktree runs without an install and takes no extra disk space. Where the disk can't clone, nothing is copied.
- There are no setup scripts. The agent runs an install when it needs one.

Git is the source of truth, so worktrees you make in a terminal show up too.

## Removing worktrees

Removing a worktree deletes its folder and local branch, archives its sessions, closes its terminals, and drops its [pins](./layout.md#pins-and-the-preview). It asks first when that would lose uncommitted files or commits that exist nowhere else. A squash-merged pull request counts as merged.

You can remove one from its menu, or from the toast after archiving its last session. Bica also removes finished worktrees on its own: after a day without use once their pull request merged, or after a week when all their commits are in the default branch. It never removes one with uncommitted files or a running session, and touches only worktrees next to the project's folder, since other tools' worktrees can hold ignored files they need.

## Chats

A chat is a session with no project. Each gets a new empty folder in `~/.bica/chats`, with its own git repo, so the agent can still write files.

## Pull requests

Each branch shows its pull request's number and state, and a click opens it on GitHub. Bica asks the GitHub CLI (`gh`) for your own pull requests. Without `gh`, nothing shows.

## Sources

- [Worktrunk](https://worktrunk.dev/step/) clones gitignored files into new worktrees. [Conductor](https://www.conductor.build/docs/reference/files-to-copy) copies only the ones you list.
- Claude Code's desktop app [deletes the worktree on archive without checking](https://github.com/anthropics/claude-code/issues/56639), the bug that asking first avoids.
- [T3 Code's cleanup](https://github.com/pingdotgg/t3code/blob/main/apps/server/src/storageCleanup.ts) removes worktrees after a merge or days unused, and keeps ones with uncommitted work.
