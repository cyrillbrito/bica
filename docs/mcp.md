# MCP servers

MCP servers give the agent tools from local programs or remote services, configured under Settings → Tools → MCP servers. They are separate from [connected apps](./connectors.md), which use Composio. Bica is an MCP client only, built on `@earendil-works/pi-mcp`, and follows the Pi coding agent's MCP extension wherever Bica has no reason to differ.

## Configure and enable

Add server takes a name and one entry of the `mcpServers` shape other MCP clients share, so an entry from a server's README pastes as is. A local server uses `command`, `args`, `env`, and `cwd`; an HTTP server uses `url` and `headers`. Entries also take `description` and `timeout` (seconds per request). Fields Bica doesn't use are kept and ignored. The configuration lives in `mcp.json` in Bica's data folder, readable only by you.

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

`$NAME` and `${NAME}` in `env`, `headers`, and `oauth.clientSecret` read Bica's environment when the server connects, as in Pi, so secrets can stay out of the file; `$$` is a literal `$`. A missing variable fails the connection and names it. `~` in `command`, `args`, and `cwd` is the home folder.

Saving leaves a server off. Turn on shows a trust warning first: local programs get the host access of Bica's process, servers receive the credentials you configure, and their tools run without approval cards, writes and deletes included. Composio's approvals don't apply. Names that would collide in tool names, or replace a built-in object key such as `constructor`, are refused.

Settings shows literal `env` values, header values, OAuth client secrets, and URLs with credentials or a query as `<redacted>`. `${NAME}` references show as written. Saving a `<redacted>` marker keeps the stored value.

## Sessions and tools

Coding and Bot sessions reach enabled servers through code mode, including sessions started before the server was enabled. The tools are script-only and deferred, so their schemas stay out of the prompt: the prompt lists each server's description, and the agent finds tools with `searchTools`, `describeTool`, and `describeNamespace`. Durable gives each extension one namespace, and MCP tools live in the code mode extension, so all servers share the `mcp` namespace: `describeNamespace("mcp")` returns each server's description and the instructions from its handshake, as Pi passes them. Tool names are `mcp__<server>__<tool>`, made safe and unique by pi-mcp.

Each server connects once per calling workspace, since one Bica serves many workspaces. A local server starts in that workspace, or in its `cwd` resolved against it. MCP roots name the calling workspace. Connections open in the background when a session's prompt is prepared, so an ordinary prompt never waits on a server; a script waits at most a second for them, and a server that is still starting has no tools until a later call. Settings shows Connecting, Connected (with any number of tools, zero included), or Failed with the error and the end of a local program's stderr.

A dropped or failed connection opens again on the next tool call, as in Pi; prompt preparation doesn't retry it, so a broken server isn't restarted on every prompt. A call whose HTTP session expired runs once more on a new session, since the server never ran it. Turn off, Remove, a saved edit, and shutdown close the server's connections and processes, and a tool remembered from earlier can't run once its server is off.

Scripts receive the server's result as `{ content, structuredContent?, isError? }` and must check `isError`. The model sees text and images, with long text cut in the middle and the full text saved to a temporary file. Protocol and connection errors fail the call. Interrupted MCP calls are never replayed, because their effects are unknown, and annotation hints such as read-only don't change that.

## HTTP OAuth

An HTTP server without an `Authorization` header signs in with OAuth when it answers 401, as in Pi. Its status then asks for sign-in. Sign in opens the provider's page; after signing in, paste the whole URL you land on and choose Complete sign-in. The callback is the Settings page's own URL, so it works from a phone over Tailscale, and Bica checks it against the page that asked. Tokens refresh on their own and live in `mcp-auth.json`, tied to the server's name and configuration.

`oauth` takes `clientId`, `clientSecret`, `scope`, `clientRegistration`, and `authServerMetadataUrl` for services that need them. `callbackUrl` and `callbackPort` are ignored, since Bica chooses the callback. A registered client must allow the Settings URL.

The code is in `packages/server/src/mcp/` and `packages/client/src/mcp/`.

## Sources

- The Pi coding agent's MCP extension ([`config.ts`](https://github.com/earendil-works/pi/blob/v1.5.2/packages/coding-agent/src/extensions/mcp/config.ts), [`runtime.ts`](https://github.com/earendil-works/pi/blob/v1.5.2/packages/coding-agent/src/extensions/mcp/runtime.ts), [`tools.ts`](https://github.com/earendil-works/pi/blob/v1.5.2/packages/coding-agent/src/extensions/mcp/tools.ts)): the config shape, `${VAR}` values, OAuth on 401, reconnecting, server instructions, and the result scripts get.
- [`@earendil-works/pi-mcp`](https://github.com/earendil-works/pi/tree/v1.5.2/packages/mcp): the client, transports, naming, content limits, and the two-step OAuth sign-in.
