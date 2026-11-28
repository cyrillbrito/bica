# Native apps

November 2026. Decision: Bica has Mac and iPhone apps, built with Tauri 2 as thin shells that load the web app from a server. The Mac app keeps its server running through launchd. The browser stays a full way in, and features are built only in the web app.

## The question

The browser and its installed web app worked, but the user wanted dedicated Mac and phone apps: their own window and icon, links that open in the normal browser, the server started without a terminal, and later things the web does poorly on a phone, such as reliable push notifications and a microphone permission that sticks. Browser access had to keep working.

## What was weighed

- Electron, with the `bica` binary as a child process: the proven route, used by OpenCode, T3 Code, and Codex, at the size of Chromium plus Bun, and with no phone app.
- Electrobun: runs on Bun, but its 2.0 moved to its author's own runtime by default.
- Capacitor: phone apps around a web view, with no desktop side.
- Tauri 2: one Rust entry for the Mac and the phones, the system web view (WebKit on both Apple platforms), and capabilities that limit which pages may call native code.

Tauri won because one codebase gives both apps, and WebKit is what Safari on the phone already runs Bica in. OpenCode left Tauri for Electron over WebKit drawing its Solid UI slower and differently; that hasn't shown up with Bica's UI, and moving the shell to Electron later would leave the web app untouched.

## Decisions and why

- **The UI comes from the server, not from the app.** Bundling the client would make every app/server pair a version to keep compatible, and need the socket to accept other origins. Loading it from the server keeps the rule that a client always loads its UI from the server it talks to. Home Assistant's companion app works the same way. The cost is that the app shows nothing until a server answers.
- **Server pages get no native access.** Anything the Bica window could call, every server it connects to and every artifact or agent-made page could call too. So only the bundled picker has commands, each checks it is called from there, and link handling runs in Rust on navigation events instead of a JavaScript bridge. Future native features, such as notifications, have to keep this line: native code acts on its own, it isn't called by server pages.
- **Links:** same origin stays, HTTP and HTTPS elsewhere open in the default browser, other schemes are refused. WebKit applies the navigation callback to iframes too, which is why same-origin artifact frames are allowed through.
- **The server outlives the app.** A trial stopped the server on quit, which ended agent runs and cut off the phone. Now the app attaches to a server on port 3141 when one answers, and otherwise loads a launchd agent that runs the bundled binary on `~/.bica/data`. It uses the real data folder so the app and the browser share sessions and sign-ins; a copy would drift, and two servers refreshing one OAuth token can sign each other out.
- **The phone only connects.** iOS can't run Bun or child processes, so the phone app asks for the server's address. It accepts only HTTPS `.ts.net` and loopback addresses, the hosts the server already trusts, instead of widening what the server accepts. There is still no login, so the tailnet is the lock ([self-hosted auth](../explorations/self-hosted-auth.md)).
- **No team ID or machine names in the repo.** The team comes from `APPLE_DEVELOPMENT_TEAM` at build time, and `src-tauri/gen`, where Xcode keeps signing settings, is ignored.

## What was found along the way

- A window size set for the Mac also applied on the phone, which drew the desktop layout off the screen's edge. Size and title are desktop only.
- WebKit hides `navigator.mediaDevices` without a microphone description in the app's Info.plist, which broke calls and dictation.
- `tauri ios dev` loads the picker over Wi-Fi from the Mac; the debug build from `tauri ios build` carries it inside instead.
- Setting up signing hit Apple's license agreement, a missing intermediate certificate, and an unregistered device; [native.md](../native.md) lists each fix, and `doctor` checks them.

## Left open

Push notifications, a menu to switch servers or stop the background server, signing and notarizing, releases and TestFlight, Android (code and config exist, never built), and a login so an app can reach a server outside the tailnet.

## Since

The Mac app became the main way to run Bica, so the parts that did its job another way went: the `bica` command's keys and Chrome app window, the web app manifest and icon badge, the install guide for the binary, and its release workflow. `bica` stays as the server the app runs, and the way to run Bica on a machine without the app.

## Sources

- [Tauri project structure](https://v2.tauri.app/start/project-structure/), [capabilities](https://v2.tauri.app/security/capabilities/), [opener](https://v2.tauri.app/plugin/opener/), [sidecars](https://v2.tauri.app/develop/sidecar/), and [shell](https://v2.tauri.app/plugin/shell/), which can't spawn processes on iOS or Android
- [OpenCode's move from Tauri to Electron](https://dev.to/brendonovich/moving-opencode-desktop-to-electron-4hip)
- [Home Assistant's companion app](https://companion.home-assistant.io/)
