# Native apps

The Mac and iPhone apps are windows onto a Bica server. Each window opens on a small server picker, then loads Bica's UI from the chosen server, the same pages a browser gets. The Mac app can also run a server on the Mac.

```mermaid
flowchart TD
  Window["App window"] --> Picker["Server picker (bundled in the app)"]
  Picker -->|Connect| Server["A Bica server: this Mac, Tailscale, any URL"]
  Picker -.->|"Mac only: run one here"| Server
  Server -->|"serves the UI and the socket"| Window
```

Both apps are Tauri 2 shells around the system web view. Features are built in the web app, never in the shell, so a UI change reaches every app without a rebuild, and an app and its server can't drift apart on versions.

## The server picker

- The picker lists saved servers, each a URL, with a green dot when Bica answers there. On the Mac it also lists This Mac.
- Bica answers when the server's `GET /health` returns `{ "app": "bica" }`. An address that reaches another site counts as down, and Connect refuses it.
- An address can skip the scheme and the port. Without a port, the picker tries the scheme's default, then 3141, then 3142, and saves the first that answers.
- Always connect to this server, off by default, skips the picker at launch. The picker comes back when that server doesn't answer.

## Mac

Picking This Mac when nothing runs there offers two ways to run the bundled `bica` server:

- Only while the app is open: the app starts it and stops it on quit.
- Keep running when I quit: a launchd agent runs it, so agents, schedules, and phone access go on after the app quits, and it starts at login.

Either way it uses the same data folder as every other way to run Bica ([running.md](running.md)).

A Bica window has no title bar, as in Claude's Mac app. The window buttons sit in the sidebar's top row, with the sidebar toggle and Back and Forward after them. Dragging that row moves the window, and a double-click zooms it.

- The web view adds `BicaMac/<version>` to its user agent, which tells the page to draw that row.
- Only a server whose `GET /health` says `macOverlay: true` gets that window. An older server's window keeps a standard title bar.
- The picker keeps a standard title bar.

The File menu has New Window (⌘N), which opens another picker so each window can show a different server, and Switch Server… (⇧⌘S) for the window in front.

A released Mac app updates itself, at launch and from Bica → Check for Updates…. Installing restarts the app and the launchd server ([releasing.md](releasing.md#updates)).

## iPhone

The phone runs no server, since iOS can't run Bun. Its picker is the same list without This Mac. Reach the Mac through `tailscale serve` ([running.md](running.md#remote-access)).

## Security

Server pages get no native access, because anything the Bica window could call, every server, artifact, and agent-made page could call too. Only the bundled picker has native commands.

- The one exception is the Mac title bar. Server windows may start a window drag and zoom the window, and only from loopback and `*.ts.net` addresses. The `window-drag` capability in `tauri.conf.json` grants it.
- Links to other sites open in the default browser.
- The picker accepts only Tailscale HTTPS and loopback addresses, the ones the server already trusts.

## Building

- `bun run dev:native` runs the Mac app from source, and `bun run build:native` builds `Bica.app`. Both need `bun run build:bica` first. Signed builds come from the release workflow ([releasing.md](releasing.md)).
- `bun run --cwd packages/native ios` builds the iPhone app and installs it on a connected phone. It needs `APPLE_DEVELOPMENT_TEAM` set.
- `bun run --cwd packages/native doctor` (`-- --ios` for the phone) checks the toolchain and prints a fix for each gap.
- `bun run --cwd packages/native test` runs the Rust tests, which `bun run checks` leaves out.

## Code

- `packages/native/launcher/`: the picker page.
- `packages/native/src-tauri/src/lib.rs`: windows, the menu, link rules, and the picker's commands.
- `packages/native/src-tauri/src/local.rs`: running the server on the Mac.
- `packages/native/src-tauri/src/update.rs`: updates.
- `packages/native/src-tauri/tauri.conf.json`: app identity, which window gets native commands, and the window-drag exception.
- `Info.plist` and `Info.ios.plist`: the microphone permission text, without which WebKit blocks calls and dictation.
