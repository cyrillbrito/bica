# Native apps

The Mac and iPhone apps are thin Tauri 2 shells around the web app. Each window loads the Solid UI from the server it connects to, the same pages a browser gets, so the UI and the socket protocol always come from one build. The app itself holds only the window, a small server picker in `native/launcher`, link handling, and on the Mac, starting the server. Updating Bica on a machine updates every app that connects to it; an app needs a rebuild only when the shell changes. The browser stays a full way in, with nothing native required.

`native/` is a Bun workspace package with the Rust side in `native/src-tauri`. Desktop and phone share one entry, `src-tauri/src/lib.rs`, with `cfg(desktop)` and `cfg(mobile)` where they differ.

## Mac

The app opens straight into Bica on `http://127.0.0.1:3141`, the same server and data as `bica` in the browser, so sessions, projects, and sign-ins are shared. While the server starts, the picker shows "Starting Bica…" and then closes.

- If a server already answers on that port, the app attaches to it.
- Otherwise it writes the launchd agent `~/Library/LaunchAgents/sh.bica.server.plist` and loads it. The agent runs the `bica` binary bundled in the app on `~/.bica/data`, with the login shell's `PATH` so agents find `git`, `bun`, and the rest. Its output goes to `~/Library/Logs/Bica/sh.bica.server.log`.
- If the data folder's `server.pid` names a live server on another port, the app says so and starts nothing, since one data folder takes one server.

The server outlives the app: quitting leaves agent runs, schedules, and phone access going. launchd starts it again after a crash and at login. To stop it for good:

```sh
launchctl bootout gui/$(id -u)/sh.bica.server
rm ~/Library/LaunchAgents/sh.bica.server.plist
```

The agent points at the binary inside the app, so moving the app breaks it until the app's next start rewrites it. Starting a server is built for macOS only; elsewhere, run `bica` and the app attaches.

`BICA_DATA_DIR` and `BICA_APP_PORT` move the data folder and port, for testing. Another port gets its own agent, `sh.bica.server.<port>`, so a test never replaces the real one.

## iPhone

The phone runs no server. The picker asks once for the dev machine's address and remembers it, then opens Bica from there. Use the HTTPS address from `tailscale serve`, as [deploy.md](deploy.md#remote-access) describes, with the Tailscale app on the phone. The picker accepts HTTPS `.ts.net` addresses and loopback ones, the hosts Bica's server already trusts, and nothing else.

There is no login: anyone who reaches the address can run commands on the dev machine. Keep it inside the tailnet, never `tailscale funnel`.

Android shares the code and config (`tauri.android.conf.json`) but hasn't been built yet.

## Building

Install Rust with `rustup` in its default place: Xcode's build step looks for it there. On a Mac, from the repo root:

```sh
bun install
bun run build:bica
bun run --cwd native dev     # run it
bun run --cwd native build   # Bica.app in native/src-tauri/target/release/bundle
```

Set `CI=true` when no terminal answers prompts. The preparation step copies `dist/bica/bica` into the app, so build it on the architecture the app is for. The app is unsigned and not notarized.

For the iPhone, install full Xcode, CocoaPods (`brew install cocoapods`), and the targets `rustup target add aarch64-apple-ios aarch64-apple-ios-sim`. Sign in to Xcode with an Apple developer account, pair the phone, and turn on Developer Mode. Then, with your team ID:

```sh
cd native
bun run tauri ios init
APPLE_DEVELOPMENT_TEAM=<team> bun run tauri ios build --debug --export-method debugging
```

`tauri ios dev` serves the picker from the Mac over Wi-Fi, so it fails without Local Network access; the build above puts it in the app. Install the `.ipa` from `src-tauri/gen/apple/build/arm64` with Xcode, or with `xcrun devicectl device install app`. The first build for a new phone needs `xcodebuild -allowProvisioningDeviceRegistration` once to add it to the team. `src-tauri/gen` is generated and ignored.

Icons come from `icon.svg` (the favicon on the macOS icon grid) and `icon-ios.svg` (full square, for phones). `bun run --cwd native icons` regenerates `src-tauri/icons`.

## Native boundary

Only the bundled picker has native commands, through the `launcher` capability in `tauri.conf.json`. The Bica window and its frames have no capabilities: no opener, files, or processes. Each command also checks that the calling window is the picker on its bundled origin. No remote URLs get capabilities, and the server keeps its origin and host checks.

Link handling runs in Rust, so server pages never call into the app. Same-origin navigation stays in the window. Other HTTP and HTTPS links, including `target="_blank"` and `window.open`, open in the default browser. Every other scheme is refused. WebKit applies these rules to iframes too, so artifacts stay in their sandboxed frames. `cargo test --lib` in `native/src-tauri` covers the rules and the accepted server addresses.

`Info.plist` and `Info.ios.plist` hold the microphone description, which WebKit needs before it exposes `navigator.mediaDevices`; without it calls and dictation fail. The system asks for access the first time.

Not built yet: push notifications, a menu to stop the server or switch servers, automatic updates, signing, and releases.

## Sources

- [Tauri project structure](https://v2.tauri.app/start/project-structure/)
- [Tauri capabilities](https://v2.tauri.app/security/capabilities/)
- [Tauri opener](https://v2.tauri.app/plugin/opener/)
- [Home Assistant's companion app](https://companion.home-assistant.io/), which loads each server's own web UI the same way
