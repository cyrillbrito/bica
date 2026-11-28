# Native apps

The Mac app is how Bica runs: it starts the server and shows it in its own window. The iPhone app connects to that server from the phone. Both are thin Tauri 2 shells that load the UI from the server, the same pages a browser gets, so the UI and the socket protocol always come from one build. A browser still works as a way in, with nothing native required.

The app itself holds only the window, a small server picker in `packages/native/launcher`, link handling, and on the Mac, starting the server. A change to the UI reaches every app without a rebuild, once its server runs the new code.

`packages/native/` is a Bun workspace package with the Rust side in `packages/native/src-tauri`. Desktop and phone share one entry, `src-tauri/src/lib.rs`, with `cfg(desktop)` and `cfg(mobile)` where they differ.

## Mac

The app opens Bica on `http://127.0.0.1:3141`. While the server starts, the picker shows "Starting Bica…" and then closes.

```mermaid
flowchart TD
  Open["The app opens"] --> Answers{"Something answers on 3141?"}
  Answers -->|yes| Attach["Show that server"]
  Answers -->|no| Pid{"server.pid names a live server on another port?"}
  Pid -->|yes| Refuse["Say so and start nothing"]
  Pid -->|no| Launchd["Load the launchd agent, which runs the bundled bica"]
  Launchd --> Attach
```

- The server it attaches to can be any of them: its own, `bun run start`, or `bica` started by hand. They all use `~/.bica/data`, so sessions, projects, and sign-ins are the same in each.
- The launchd agent, `~/Library/LaunchAgents/sh.bica.server.plist`, runs the `bica` binary bundled in the app with the login shell's `PATH`, `VISUAL`, and `EDITOR`, so agents find `git`, `bun`, and the rest, and Open in editor finds the editor. Its output goes to `~/Library/Logs/Bica/sh.bica.server.log`.
- One data folder takes one server, which is why the app refuses to start a second one ([running.md](running.md#the-server-alone)).

Settings → Server shows which server a window talks to, the commit its code came from, and whether launchd runs it.

The server outlives the app: quitting leaves agent runs, schedules, and phone access going. launchd starts it again after a crash and at login. To stop it for good:

```sh
launchctl bootout gui/$(id -u)/sh.bica.server
rm ~/Library/LaunchAgents/sh.bica.server.plist
```

The agent points at the binary inside the app, so moving the app breaks it until the app's next start rewrites it. A rebuilt app replaces the binary but not the running server. To restart it on the new one:

```sh
launchctl kickstart -k gui/$(id -u)/sh.bica.server
```

`BICA_DATA_DIR` and `BICA_APP_PORT` move the data folder and port, for testing. Another port gets its own agent, `sh.bica.server.<port>`, so a test never replaces the real one.

## iPhone

The phone runs no server, since iOS can't run Bun or child processes. The picker asks once for the dev machine's address and remembers it, then opens Bica from there. Use the HTTPS address from `tailscale serve`, as [running.md](running.md#remote-access) describes, with the Tailscale app on the phone. The picker accepts HTTPS `.ts.net` addresses and loopback ones, the hosts Bica's server already trusts, and nothing else.

There is no login: anyone who reaches the address can run commands on the dev machine. Keep it inside the tailnet, never `tailscale funnel`.

Android shares the code and config (`tauri.android.conf.json`) but hasn't been built yet.

## Building

`bun run --cwd packages/native doctor` checks what the Mac build needs, and `doctor -- --ios` adds the iPhone's needs; each missing piece prints its fix. In short:

- Rust through `rustup` in its default place, `~/.cargo`: Xcode's build step looks only there.
- `dist/bica/bica`, from `bun run build:bica`. `prepare.ts` copies it into the app, so build it on the architecture the app is for.
- For the iPhone: full Xcode, CocoaPods, the targets `aarch64-apple-ios` and `aarch64-apple-ios-sim`, an Apple Development certificate, `APPLE_DEVELOPMENT_TEAM` set to the team ID, and a paired phone in Developer Mode.

Commands, from the repo root:

- `bun run dev:native` runs the Mac app from source.
- `bun run build:native` makes `Bica.app` in `packages/native/src-tauri/target/release/bundle/macos`, unsigned and not notarized. Copy it into `/Applications` to open it like any other app. Add `-- --debug --bundles app` for a quicker debug build in `target/debug`.
- `bun run --cwd packages/native ios` builds the iPhone app and installs and opens it on the connected phone (`BICA_IOS_DEVICE` picks one by name or UDID). It runs `tauri ios init` the first time and registers a new phone or app ID with the team when the build asks for it.
- `bun run --cwd packages/native test` runs the Rust tests. `bun run checks` doesn't, since it doesn't need Rust.
- `bun run --cwd packages/native icons` regenerates `src-tauri/icons` from `icon.svg` (the favicon on the macOS icon grid) and `icon-ios.svg` (full square, as phones round it themselves).

Set `CI=true` for Tauri commands run without a terminal that answers prompts. Tauri rejects `CI=1`, which some shells set, so override it there too. `src-tauri/gen` is generated by `tauri ios init` and ignored; delete it after changing the identifier or the iOS config, and the next `ios` run makes it again.

### iPhone builds

`tauri ios dev` loads the picker from the Mac over Wi-Fi, so on a phone it fails without Local Network access, and the app stops working away from that network. `ios.ts` builds with `tauri ios build --debug --export-method debugging` instead, which puts the picker inside the app, and installs with `xcrun devicectl`. On the Simulator, `bun run --cwd packages/native tauri ios dev "<simulator name>"` works, since the Simulator shares the Mac's network.

Problems met the first time, and their fixes, which `doctor` repeats:

- "rustup could not choose a version of cargo": Rust lives somewhere other than `~/.cargo`. Tauri passes Xcode a trimmed environment, so `RUSTUP_HOME` and `CARGO_HOME` don't reach it.
- "PLA Update available" when making a certificate: accept Apple's new agreement at developer.apple.com/account.
- A certificate that shows but isn't valid: the Apple WWDR G3 intermediate is missing from the keychain.
- "Device isn't registered" or "No profiles for 'sh.bica.app'": the phone or app ID isn't on the team yet. Xcode's own build with `-allowProvisioningDeviceRegistration` adds it; `ios.ts` does this.
- No keyboard in the server field: iPhone Mirroring is on, which hides the on-screen keyboard in favour of the Mac's.

## Native boundary

Only the bundled picker has native commands, through the `launcher` capability in `tauri.conf.json`. The Bica window and its frames have no capabilities: no opener, files, or processes. Each command also checks that the calling window is the picker on its bundled origin. No remote URLs get capabilities, and the server keeps its origin and host checks.

Link handling runs in Rust, so server pages never call into the app. Same-origin navigation stays in the window. Other HTTP and HTTPS links, including `target="_blank"` and `window.open`, open in the default browser. Every other scheme is refused. WebKit applies these rules to iframes too, so artifacts stay in their sandboxed frames. `cargo test --lib` in `packages/native/src-tauri` covers the rules and the accepted server addresses.

`Info.plist` and `Info.ios.plist` hold the microphone description, which WebKit needs before it exposes `navigator.mediaDevices`; without it calls and dictation fail. The system asks for access the first time.

## Changing it

- The picker page: `packages/native/launcher`, plain HTML and JavaScript with no build step, since it is the one page with native commands.
- Window, links, starting the server, and the commands: `src-tauri/src/lib.rs`. A new command needs its name in `build.rs` and in the `launcher` capability in `tauri.conf.json`; never give a capability to the Bica window.
- Name, identifier, windows, and the content security policy of the picker: `tauri.conf.json`. Changing the identifier gives the phone a new app with its own saved server, and needs `src-tauri/gen` made again.
- Microphone and other permission texts: `Info.plist` for the Mac, `Info.ios.plist` for the phone.
- Anything in Bica's own UI: the web app. The apps show it as it is, so a client change reaches them with no rebuild.

Why it is built this way, and what was weighed against it, is in [the native apps record](records/native-apps.md).

## Sources

- [Tauri project structure](https://v2.tauri.app/start/project-structure/)
- [Tauri capabilities](https://v2.tauri.app/security/capabilities/)
- [Tauri opener](https://v2.tauri.app/plugin/opener/)
- [Home Assistant's companion app](https://companion.home-assistant.io/), which loads each server's own web UI the same way
