# MCP servers

An MCP server gives the agent tools from a program on the dev machine or from a service over HTTP, such as Figma. You add them in Settings → Tools → MCP servers. [Connected apps](./connectors.md) are separate: they go through Composio, and ask before they change anything.

## Add a server

Give it a name and paste its entry from the server's README, the `mcpServers` shape every MCP client shares:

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

- `$NAME` and `${NAME}` in `env`, `headers`, and `oauth.clientSecret` read Bica's environment, so a key can stay out of the file. `$$` is a literal `$`.
- A program starts in your home folder, or in its `cwd`. `~` is home there, in `command`, and in `args`.
- `description` tells the agent what the server is for, and `timeout` is how many seconds one call may take, 60 by default.

Save turns the server on, and its row shows live whether it is connecting, connected with how many tools, waiting for you to sign in, or not connected and why. The switch turns it off and on, Reconnect starts it over, and Edit shows the entry as saved, keys included.

## Trust

A program runs as you, with Bica's access to the machine. Its tools run without approval cards, writes and deletes included. So only you add servers, in Settings: Bica never reads one from a project's files, and a cloned repo can't start a program.

Keys stay out of transcripts. The agent hears only that a server isn't connected, since the reason can quote what the program printed. The entries and sign-ins are files in the data folder that only you can read.

## Sign in

A service that wants an OAuth sign-in shows Sign in on its row. It opens the service's page, which sends the browser back to Settings, and the server connects. Tokens refresh on their own. Editing or removing the server forgets the sign-in.

Services accept a return address over HTTPS or on localhost, so sign in from the Mac or over Tailscale HTTPS. One that needs a client you registered takes `clientId`, `clientSecret`, and `scope` inside `oauth`, and must allow `<Bica's address>/settings/tools`.

## In sessions

Every session and bot has the tools of the servers that are on, also when it started before they were added. Scripts in code mode call them, and the prompt has one line per server, so a server with a hundred tools costs no context until it's used.

A server has one connection, which all sessions share, so a program runs once however many worktrees are open, and doesn't know which one a call comes from. One that works on a project takes the folder in its `cwd` or in the call.

Servers connect in the background when Bica starts, and a script that needs one waits up to a minute. A dropped connection opens again at the next call. One that never connected is tried again while an agent works, once a minute at most.

## Sources

- [`@earendil-works/pi-mcp`](https://github.com/earendil-works/pi/tree/main/packages/mcp): the client, the sign-in, and the names of tools.
- [Pi Roam's MCP plugin](https://github.com/earendil-works/pi/tree/main/apps/roam/plugins/mcp): one shared connection per server, a namespace each, and servers still connecting.
