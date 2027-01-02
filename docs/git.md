# Git

The side panel's Changes tab is where you stage, commit, and push the agent's work. It is modelled on VS Code's source control.

- The branch row pulls (fast-forward only), pushes, or publishes a new branch.
- The commit box commits what's staged, or everything when nothing is. Its menu adds Commit and push, and Amend last commit.
- Staged and Changes list the files. A click opens the diff ([files.md](./files.md)), and the menu stages, unstages, or discards. A very long list draws only its first files, and Show more adds the next ones. Counts, Stage all, a folder's menu, and a commit still take in every file.
- Commits lists the branch's history, loading more as you scroll, up to a limit. An arrow marks the ones not pushed yet, and a click opens a commit full size with its files. For GitHub and GitLab, its menu opens it there.

A submodule with changes gets its own section.

## Commit messages

With a fast model set ([models.md](./models.md#which-model-does-what)), committing with an empty box has the model write the message. Write message drafts one into the box first, so you can review it.

The message is one short line that says what the commit does. The model works from the diff, from recent commits, to match their style, and from what you asked your agents in this workspace, which holds the why that a diff can't show.

## Folders without git

A folder you add as a project gets a repo if it has none, unless it sits inside another one. So do chats.
