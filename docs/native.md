# Native apps

The Mac and iPhone apps are windows onto a Bica server. Each window opens on a small server picker, then loads Bica's UI from the chosen server, the same pages a browser gets. The Mac app can also run a server on the Mac.

```mermaid
flowchart TD
  Window["App window"] --> Picker["Server picker (bundled in the app)"]
  Picker -->|Connect| Server["A Bica server: this Mac, Tailscale, any URL"]
  Picker -.->|"Mac only: run one here"| Server
  Server -->|"serves the UI and the socket"| Window
```

Both apps are Tauri 2 shells around the system web view. Features are built in the web app, never in the shell, so a UI change reaches every app without a rebuild. The UI always comes from the server the window talks to, so an app and a server can't drift apart on versions.

## The server picker

The picker lists saved servers, each just a URL, with a dot that is green when Bica answers there. On the Mac it also lists This Mac. You can add a server by its address or remove it.

Bica answers means the server's `GET /health` returns `{ "app": "bica" }`, so an address that reaches another site counts as down, and Connect refuses it. An address can be typed without a scheme (`https`, or `http` for loopback) and without a port. Without a port, the picker tries the scheme's default port, then 3141, then 3142, and saves the first where Bica answers.

Always connect to this server is off by default. With it on, the window skips the picker at launch, and the picker comes back when that server doesn't answer.

## Mac

Picking This Mac when nothing runs there offers two ways to run the bundled `bica` server:

- Only while the app is open: the app starts it and stops it on quit.
- Keep running when I quit: a launchd agent runs it, so agent runs, schedules, and phone access go on after the app quits, and it starts again at login.

Either way it uses the same data folder as every other way to run Bica ([running.md](running.md)).

A Bica window has no title bar: the page runs up under the window buttons, which sit in the sidebar's top row with the sidebar toggle and Back and Forward after them, as in Claude's Mac app. Dragging that row moves the window, and a double-click zooms it. The web view adds `BicaMac/<version>` to its user agent, which is how the page knows to draw that row; a browser and the phone get the usual layout. The picker keeps a standard title bar.

Only a server whose `GET /health` says `macOverlay: true` gets that window, since only its page draws the row. An older server's window keeps a standard title bar and no `BicaMac/` token, so its page lays out as in a browser. The app asks when it connects, and Switch Server builds the window again when the new server differs.

The File menu has New Window (⌘N), which opens another picker so each window can show a different server, and Switch Server… (⇧⌘S), which brings the picker back for the window in front.

A released Mac app updates itself. It offers an update at launch and from Bica → Check for Updates…, and installing one restarts the app and the launchd server, since both run what's inside the app ([releasing.md](releasing.md#updates)).

## iPhone

The phone runs no server, since iOS can't run Bun. Its picker is the same list without This Mac. Reach the Mac through `tailscale serve` ([running.md](running.md#remote-access)).

## Security

Server pages get no native access, because anything the Bica window could call, every server, artifact, and agent-made page could call too. Only the bundled picker has native commands.

The one exception is the Mac title bar. With it hidden, the page's top row has to move the window, so Mac server windows may start a window drag and zoom the window (`core:window:allow-start-dragging` and `core:window:allow-internal-toggle-maximize`), and only from loopback and `*.ts.net` addresses. Any page there could do the same, which moves or zooms the window and nothing else. The `window-drag` capability in `tauri.conf.json` grants it. Links to other sites open in the default browser. The picker accepts only Tailscale HTTPS and loopback addresses, the ones the server already trusts.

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
