# Native apps

The Mac and iPhone apps are windows onto a Bica server. Each window opens on a small server picker, then loads the same pages a browser gets from the server you choose. The Mac app can also run a server itself.

Both are thin Tauri 2 shells around the system's web view. Features are built in the web app, never in the shell. So a UI change reaches every app without a rebuild, and an app and its server can't drift apart.

## The server picker

It lists the servers you saved, with a green dot where Bica answers. An address works without a scheme or a port, since the picker tries the usual ones. Always connect to this server skips the picker at launch, as long as that server answers.

## Mac

Picking This Mac when nothing runs there offers two ways to run the server:

- Only while the app is open stops it when you quit.
- Keep running when I quit makes it a background server that also starts at login, so agents, schedules, and the phone go on without the app.

A Bica window has no title bar. The window buttons sit in the sidebar's top row, which also drags the window. ⌘N opens another window with its own picker, and ⇧⌘S switches the server of the one in front. The app updates itself ([releasing.md](./releasing.md#updates)).

## iPhone

The phone runs no server, so its picker has no This Mac. It reaches yours over Tailscale ([running.md](./running.md#remote-access)).

## Security

Pages from a server get no native access. Whatever they could call, every artifact and agent-made page could call too. The one exception is on the Mac, where the top row may drag and zoom the window. Only the picker, which is bundled in the app, can start servers or connect. It accepts loopback and Tailscale HTTPS addresses only, and links to other sites open in your browser.

## Building

- `bun run dev:native` runs the Mac app from source, and `bun run build:native` builds `Bica.app`. Both need `bun run build:bica` first.
- `bun run --cwd packages/native ios` builds the iPhone app and installs it on a connected phone. It needs Xcode, and `APPLE_DEVELOPMENT_TEAM` set.
- `bun run --cwd packages/native doctor` checks the toolchain and prints a fix for each gap. Add `-- --ios` for the phone.
- `bun run --cwd packages/native test` runs the Rust tests, which `bun run checks` leaves out.

The picker is in `packages/native/launcher/`, and the shell in `packages/native/src-tauri/`.
