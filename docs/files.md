# Files and diffs

Every workspace ([projects.md](./projects.md)) has a page for reviewing the agent's work: one file, diff, or commit at full size, with the side panel's Changes ([git.md](./git.md)) and Files tabs beside it. With nothing open, it is the new session page for that workspace.

What you open belongs to the workspace and not to a session, since several sessions can share a folder. It lives in the URL, so reload, back, and links all work. It also gets a row in the sidebar, which you can [pin](./layout.md#pins-and-the-preview).

## Opening a file

- A switch jumps between a file and its diff. Diffs are side by side or unified, and always unified on a phone. Changes in whitespace alone are left out.
- Images, PDFs, audio, and video show as themselves.
- Markdown, HTML, and Mermaid files open rendered, and the eye button shows the source.
- Download saves the file to the device you are on. Open in editor, in the menus, opens it on the dev machine.

The lists in Files and Changes work the same way: ⌘ click and shift click pick several files, and the menu acts on all of them.

## Links in replies

A path in a reply is a link, whether it stands in backticks, in a Markdown link such as `[the plan](docs/plan.md)`, or, in full, on its own. It can be absolute or relative to the session's folder, and may end in a line number. In a Markdown file you have open, paths start from that file's folder. A file opens on its workspace page, and one outside every workspace, such as a report in a temp folder, opens over the chat, or on a page of its own when there is no chat open. ⌘ click opens it in your editor, and Alt click shows it in Finder.

In backticks, a path and a command can look alike. `docs/plan.md` can only be a path, so it is always a link. A name with a space, a bracket, or an accent, such as `docs/meeting notes.md`, looks like `cat docs/plan.md`, so it becomes a link only once the server finds that file.

## Staying live

There is no file watcher. While someone looks at a workspace, the server checks it every few seconds and after each of an agent's tool calls there, and sends what changed. An open diff refreshes when its file does.

Diffs load by the hash of their content, which git status already carries. The same hash always means the same bytes, so the browser keeps them for good, and reopening a diff loads nothing. A diff waits for the server's fresh status instead of a saved copy, so it never shows an old version first.

## Safety

Every request names a workspace, and paths that lead outside it are refused. Files reach the browser through links that another website can't guess. An HTML or SVG file runs in a sandbox, where its scripts work but can't reach Bica.

## Sources

- [Immutable responses](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control#immutable), and [`git status --porcelain=v2`](https://git-scm.com/docs/git-status#_porcelain_format_version_2), which gives the hashes.
