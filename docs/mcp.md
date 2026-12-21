# MCP servers

MCP servers give the agent tools from local programs or remote services, configured under Settings → Tools → MCP servers. They are separate from [connected apps](./connectors.md), which use Composio. Bica is an MCP client built on `@earendil-works/pi-mcp`, and follows the Pi coding agent's MCP extension unless it has a reason to differ.

## Configure and enable

Add server takes a name and one entry of the `mcpServers` shape other MCP clients share, so an entry from a server's README pastes as is. A local server uses `command`, `args`, `env`, and `cwd`; an HTTP server uses `url` and `headers`. Entries also take `description` and `timeout` (seconds per request). Other fields are kept and ignored. The configuration lives in `mcp.json` in the data folder, readable only by you.

```json
{
  "command": "npx",
  "args": ["-y", "<mcp-server-package>"],
  "env": { "API_KEY": "${API_KEY}" }
}
```

```json
{
  "url": "https://mcp.example.com/mcp",
  "headers": { "Authorization": "Bearer ${MCP_TOKEN}" }
}
```

`$NAME` and `${NAME}` in `env`, `headers`, and `oauth.clientSecret` read Bica's environment when the server connects, so secrets can stay out of the file. `$$` is a literal `$`, and a missing variable fails the connection. `~` in `command`, `args`, and `cwd` is the home folder.

A saved server starts off. Turn on shows a trust warning first:

- Local programs get the host access of Bica's process.
- Servers receive the credentials you configure.
- Their tools run without approval cards, writes and deletes included.

Settings shows secrets and URLs with credentials as `<redacted>`, and `${NAME}` references as written. Saving a `<redacted>` marker keeps the stored value.

## Sessions and tools

Coding and Bot sessions reach enabled servers through code mode, including sessions started before the server was enabled. The tools are script-only, so their schemas stay out of the prompt. The prompt lists each server's description, and the agent finds tools with `searchTools`, `describeTool`, and `describeNamespace("mcp")`, which also returns each server's own instructions. Tool names are `mcp__<server>__<tool>`.

Each server connects once per workspace, and a local one starts in that workspace or in its `cwd` resolved against it. Connections open in the background, so a prompt never waits on a server. Settings shows Connecting, Connected with its tool count, or Failed with the error and the end of a local program's stderr.

A dropped connection opens again on the next tool call. Turn off, Remove, a saved edit, and shutdown close the server's connections and processes.

Scripts receive `{ content, structuredContent?, isError? }` and must check `isError`. Long text is cut in the middle, with the full text saved to a temporary file. Interrupted MCP calls are never replayed, since their effects are unknown.

## HTTP OAuth

An HTTP server without an `Authorization` header signs in with OAuth when it answers 401. Its status then asks for sign-in:

1. Sign in opens the provider's page.
2. After signing in, paste the whole URL you land on.
3. Choose Complete sign-in.

The callback is the Settings page's own URL, so it works from a phone over Tailscale. A registered client must allow that URL. Tokens refresh on their own and live in `mcp-auth.json`.

`oauth` takes `clientId`, `clientSecret`, `scope`, `clientRegistration`, and `authServerMetadataUrl` for services that need them. `callbackUrl` and `callbackPort` are ignored.

The code is in `packages/server/src/mcp/` and `packages/client/src/mcp/`.

## Sources

- The Pi coding agent's MCP extension ([`config.ts`](https://github.com/earendil-works/pi/blob/v1.5.2/packages/coding-agent/src/extensions/mcp/config.ts), [`runtime.ts`](https://github.com/earendil-works/pi/blob/v1.5.2/packages/coding-agent/src/extensions/mcp/runtime.ts), [`tools.ts`](https://github.com/earendil-works/pi/blob/v1.5.2/packages/coding-agent/src/extensions/mcp/tools.ts)): the config shape, `${VAR}` values, OAuth on 401, reconnecting, server instructions, and the result scripts get.
- [`@earendil-works/pi-mcp`](https://github.com/earendil-works/pi/tree/v1.5.2/packages/mcp): the client, transports, naming, content limits, and the two-step OAuth sign-in.
