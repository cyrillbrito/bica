# Files and diffs

Every workspace ([projects.md](./projects.md)) has a workspace page for reviewing the agent's work: one file, diff, or commit full size in the centre, with the [side panel](./layout.md)'s Files and Changes ([git.md](./git.md)) tabs on the right.

Files, diffs, and commits belong to the workspace, not a session, since several sessions can share a worktree. So they always open on the workspace page, and Back returns to the session.

The files stay on the dev machine. The browser asks the server for them and never reads the disk.

## With nothing open

With nothing open, the workspace page is the new session page ([sessions.md](./sessions.md)) with this workspace picked. Picking another workspace moves to its page. New worktree and a new chat move to home, since they have no folder yet.

## Opening a file

What's open lives in the URL, so reload, back, and links all work.

- A switch jumps between a file and its diff. Diffs are side by side or unified, and always unified on a phone. Whitespace-only changes are left out.
- Images, PDFs, audio, and video show as themselves, before and after side by side in a diff.
- Markdown, HTML, and Mermaid files open rendered, and the eye button shows the source. HTML runs in a sandbox with no access to Bica.
- A Markdown file's YAML frontmatter shows at the top as properties, like Obsidian's. Replies don't get this, since a leading `---` there is usually a rule.
- Obsidian's `[[wikilinks]]` read as links but don't open, since Obsidian resolves them by name across the vault.
- Open in editor starts your editor on the dev machine, from `VISUAL` or `EDITOR`.
- Download saves the file through the browser, so it reaches a phone or another computer.

Paths in replies are links that open in Bica:

- A file opens on its workspace page, and a folder opens its workspace.
- A file outside every workspace, such as a report in a temp folder, opens over the chat, with a button for a new tab. Away from a session page it opens in a new tab.
- ⌘ click opens it in the editor, and Alt click shows it in Finder.

## Pins and the preview

- What's open shows in the sidebar under its workspace as the preview, in italics, like VS Code's preview tab. It goes once you leave the page.
- Pin it to keep it: the pin at the row's end, the one in the view's header, a double-click, or a file's or commit's menu. The pin on a pinned row removes it.
- A file and its diff are one row.
- Pins live on the server, so every device lists the same ones. A removed worktree's pins go with it.

## File lists

The Files tab shows the whole tree with git colors and a name search. Each workspace keeps its open folders and scroll, and each file and diff its scroll, while the tab is open.

Every file list, in Files and in Changes, works the same way: ⌘ click and shift click select several files, and the menu acts on all of them. Changed files show as a tree or a flat list.

## Staying live

There is no file watcher. While someone looks at a workspace, the server checks git status and the file list now and then, and after each of an agent's tool calls there. It sends only real changes. An open diff refreshes when its file changes.

## Loading diffs

Git status carries each changed file's blob hash for both sides. A diff reads each side over HTTP at `/blob/<hash>`, and the browser caches it for good, since a hash always means the same bytes. Reopening a diff, or staging what you saw, loads nothing.

A diff waits for the server's fresh status, never a copy saved on the device, so it never shows an old version first. A file that changed again before the browser asked comes back as it is now, marked not to cache. Very large files, submodules, conflicts, and huge change sets load through the socket instead.

## Safety

Every request names a workspace, and paths that lead outside it are refused. Large or binary files aren't shown as text.

- Blobs need no token: anyone who reaches them already reaches the socket, which has no login either ([self-hosted-auth.md](./explorations/self-hosted-auth.md)).
- Downloads and files outside every workspace go over `/download/<token>/<name>`. The socket hands out each link with a random token that lasts an hour, so another website can't guess one, even through DNS rebinding.
- HTML and SVG render under `Content-Security-Policy: sandbox` without `allow-same-origin`, on an opaque origin. The socket refuses their `Origin: null`, and Bica's other routes are cross-origin to them.

## Sources

- VS Code's [preview mode](https://code.visualstudio.com/docs/editing/getting-started/userinterface#_preview-mode) and Zed's [preview tabs](https://zed.dev/docs/reference/all-settings#preview-tabs): one tab in italics for what you're looking at, kept by a double-click.
- Arc's sidebar, with pinned tabs above the ones that come and go: https://start.arc.net/cure-tab-overload
- [Cache-Control: immutable](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control#immutable), for responses that never change under their URL.
- [git status --porcelain=v2](https://git-scm.com/docs/git-status#_porcelain_format_version_2), which gives the HEAD and index hashes of every change.
