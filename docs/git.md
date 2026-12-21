# Git

The [side panel](./layout.md)'s Changes tab is where you stage, commit, and push the agent's work. It is modelled on VS Code's source control.

## The Changes tab

- The branch row offers pull (fast-forward only), push, or publish for a new branch.
- The commit box holds the message. Commit takes what's staged, or everything when nothing is (it then reads Commit all). Its arrow has Commit and push, and Amend last commit.
- Staged and Changes list files with lines added and removed. A click opens the diff ([files.md](./files.md)), and the menu stages, unstages, or discards. Stage all and Unstage all show when you point at the heading.
- [Commits](#commits) lists the branch's history below.

A submodule gets its own section while it has changes or commits to push or pull.

## Commits

The Commits list holds the current branch's commits, newest first, with no graph. It loads more as you scroll, and again after a commit, push, or pull.

An arrow marks a commit no remote branch has yet, Not pushed: the commits ahead of the upstream, or with no upstream, the ones not on the default branch either. A repo with no remote marks nothing.

A click opens the commit full size, with its address in the URL (`?c=<hash>`): subject, body, author, date, hash, and changed files. A file opens its diff ([files.md](./files.md#loading-diffs)). A merge shows its diff against its first parent.

Open on remote, in the commit's header and in the row's menu with Copy hash and Copy message, opens the commit on GitHub or GitLab. It shows only for those hosts, read from `origin`, and only once the commit is pushed.

## Commit messages

With a fast model ([models.md](./models.md#which-model-does-what)) set, Commit with an empty box has the model write the message. Write drafts it into the box for review, and Rewrite asks for another.

The message is one short line saying what the commit does. The model works from the diff, the repo's recent subjects to copy their style, and the prompts you gave agents in this workspace, which hold the why a diff can't show.

## Folders without git

New projects and chats without git get `git init`, unless they sit inside another repo. Any other folder without git has no Changes tab.
