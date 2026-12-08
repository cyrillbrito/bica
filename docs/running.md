# Running Bica

Bica is one server on the dev machine, and any number of windows that load the UI from it: the Mac app, the iPhone app, or a browser. The server runs the agents and keeps the data; windows only show it.

```mermaid
flowchart TD
  Mac["Mac app window"] --> Server["bica server, port 3141"]
  Phone["iPhone app or browser"] -->|"tailscale serve"| Server
  Server --> Data["~/.bica/data"]
```

## Ways to run the server

| Way | For | Port | Data |
| --- | --- | --- | --- |
| The Mac app | Using Bica | 3141 | `~/.bica/data` |
| `bica` | A machine without the Mac app, such as Linux | 3141 | `~/.bica/data` |
| `bun run start` | The built app from the repo | 3141 | `~/.bica/data` |
| `bun run dev` | Working on Bica | 3142 for Vite, 3143 for the server | the repo's `.data/` |

The Mac app runs the server from its server picker, either until the app quits or in the background ([native.md](native.md)). Settings → Server shows which server a window talks to.

One server owns a data folder at a time, since Pi Durable's store has no lock of its own. A second one on the same folder refuses to start, so a test server needs its own `BICA_DATA_DIR`.

## Rex for terminals

Terminals need [Rex](https://www.superlogical.com/rex) running on the same machine. Install its app, or its server on Linux, and Bica connects to Rex's personal server socket, or to the one `REX_SERVER` names. Bica never installs or starts Rex, and runs without terminals until Rex is up. Every Bica server on the machine, dev servers included, sees the same terminals ([terminals.md](./terminals.md#rex)).

## The `bica` binary

`bun run build:bica` compiles the server and the built client into one file, `dist/bica/bica`, that runs anywhere with no repo. `--target bun-linux-x64` cross-compiles. `bica --port` and `BICA_DATA_DIR` move the port and the data, and `bica --version` prints the release it came from. The entry is `packages/server/cli/bica.ts`.

Each release carries the binary for Linux and Apple silicon Macs ([releasing.md](releasing.md)). `curl -fsSL https://bica.sh/install | sh` installs it in `~/.local/bin` and starts nothing, so running it at login is up to you. The script is `packages/site/public/install`.

`BICA_POSTHOG_KEY` and `BICA_POSTHOG_HOST` at build time set where the binary's telemetry goes, and a build without the key sends nothing. With a key, hog's `HOG_HOST`, `HOG_PROJECT_ID`, and `HOG_PERSONAL_API_KEY` also upload the client's source maps to PostHog during the build ([telemetry.md](./telemetry.md#source-maps)).

## Remote access

Phones and other machines reach Bica through [`tailscale serve`](https://tailscale.com/kb/1312/serve), which gives the port an HTTPS address inside your tailnet:

```sh
tailscale serve --bg --https=3141 http://localhost:3141
```

HTTPS is what the microphone needs ([voice.md](voice.md)). There is no login, so never use `tailscale funnel`: the tailnet is the only lock. The server answers only to `localhost`, IP addresses, and `.ts.net` hosts, which blocks DNS rebinding; another proxy needs its host added in `packages/server/src/serve.ts`.
