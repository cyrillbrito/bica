# Running Bica

Bica is one server on the dev machine, and windows that load the UI from it. The Mac app is the usual way in: it starts the server and keeps it running. Everything else connects to a server that is already running.

```mermaid
flowchart TD
  App["Mac app"] -->|"starts through launchd"| Server["bica server, port 3141"]
  Alone["bica on a machine without the Mac app"] --> Server2["bica server, port 3141"]
  Phone["iPhone app or a browser"] -->|"tailscale serve"| Server
  Phone -.-> Server2
  Server --> Data["~/.bica/data"]
```

There are three ways to run the server, and all of them serve the same UI:

| Way | For | Port | Data |
| --- | --- | --- | --- |
| The Mac app | Using Bica | 3141 | `~/.bica/data` |
| `bica`, the server alone | A machine without the Mac app, such as Linux | 3141 | `~/.bica/data` |
| `bun run dev` | Working on Bica | 3142 for Vite, 3143 for the server | the repo's `.data/` |

`bun run start` runs the built client with the server from source, like `bica` but straight from the repo, on the same port and data. The Mac app attaches to it like any other server on 3141.

Each port is pinned and fails instead of moving to the next free one, so a proxy in front of it never points at the wrong process. Settings → Server shows which of these a window is talking to.

## The Mac app

The Mac app opens `http://127.0.0.1:3141`. When nothing answers there, it starts the `bica` binary inside it as a launchd agent, which outlives the Mac app and starts again at login. [native.md](native.md) has the details and how to build it.

## The server alone

`bun run build:bica` compiles the server, the built client, and codemode's files into one file, `dist/bica/bica`, that runs from any folder with no repo or `node_modules`. `--target bun-linux-x64` cross-compiles into `dist/bica/linux-x64/bica`, and several `--target` flags build several at once.

`bica` listens on `localhost:3141`, or `--port`, and keeps its data in `~/.bica/data`, or in `BICA_DATA_DIR`. It logs to the terminal and runs until stopped. Agent runs resume on the next start; shells don't.

One server owns a data folder at a time. Two would corrupt Pi Durable's store, which has no lock of its own, so the server writes its PID to `server.pid` there and refuses to start while that process lives. A test server needs its own `BICA_DATA_DIR`.

`packages/server/cli/bica.ts` is the entry `bica` and `bun run start` share, and `packages/server/cli/build.ts` builds the binary.

## Remote access

Phones and other machines reach Bica through [`tailscale serve`](https://tailscale.com/kb/1312/serve), which proxies a port to `https://<machine>.<tailnet>.ts.net:<port>`:

```sh
tailscale serve --bg --https=3141 http://localhost:3141
tailscale serve status
```

```mermaid
flowchart TD
  Phone["iPhone app or browser"] -->|"HTTPS inside the tailnet"| TS["tailscale serve on the dev machine"]
  TS -->|"localhost:3141"| Server["bica server"]
```

Use 3142 for the dev server, and 3144 for the website's (`bun run dev:site`). The serve config survives reboots, so only the server has to be running.

Tailscale gives HTTPS with a real certificate, which the microphone ([voice.md](./voice.md)) needs, proxies WebSockets, and stays inside the tailnet. Never use `funnel`: there is no login, and the tailnet is the only protection.

The socket and the diff blobs answer only when the address names Bica as `localhost`, an IP address, or a `.ts.net` host, so a website that points its own name at the machine (DNS rebinding) is refused. Another proxy needs its host added in `packages/server/src/serve.ts`, and for the dev server in `allowedHosts` in `packages/client/vite.config.ts` too.
