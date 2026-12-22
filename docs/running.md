# Running Bica

Bica is one server on the dev machine, and any number of windows onto it: the Mac app, the iPhone app, or a browser. The server runs the agents and keeps the data. Windows only show it.

## Ways to run the server

| Way | For | Port | Data |
| --- | --- | --- | --- |
| The Mac app | Using Bica | 3141 | `~/.bica/data` |
| `bica` | A machine without the Mac app, such as Linux | 3141 | `~/.bica/data` |
| `bun run build`, then `bun run start` | The built app from the repo | 3141 | `~/.bica/data` |
| `bun run dev` | Working on Bica | 3142 for Vite, 3143 for the server | the repo's `.data/` |

`BICA_PORT` moves the dev pair, and `BICA_DATA_DIR` the data. One server owns a data folder at a time, since two would corrupt it. A second one refuses to start, so a test server needs a folder of its own.

Terminals need [Rex](https://www.superlogical.com/rex) running on the same machine, its app or its server ([terminals.md](./terminals.md)).

## The `bica` binary

`bun run build:bica` compiles the server and the built client into one file, `dist/bica/bica`, that runs anywhere with no repo. `--target bun-linux-x64` builds it for another machine, and `bica --port` moves the port.

`BICA_POSTHOG_KEY` and `BICA_POSTHOG_HOST` at build time set where its telemetry goes. A build without the key sends nothing ([telemetry.md](./telemetry.md)).

Each release has the binary for Linux and for Apple silicon Macs ([releasing.md](./releasing.md)). `curl -fsSL https://bica.sh/install | sh` installs or updates it in `~/.local/bin`. It starts nothing, so running it at login is up to you.

## Remote access

Phones and other machines reach Bica through [`tailscale serve`](https://tailscale.com/kb/1312/serve), which gives it an HTTPS address inside your tailnet:

```sh
tailscale serve --bg --https=3141 http://localhost:3141
```

There is no login, so the tailnet is the only lock. Anyone who reaches Bica has a shell on the machine, so never use `tailscale funnel`, which opens it to the internet.

The microphone needs the HTTPS address ([voice.md](./voice.md)). The server answers only to `localhost`, IP addresses, and `.ts.net` names, so another website can't point its own name at it. Another proxy needs its host added in `packages/server/src/serve.ts`.
