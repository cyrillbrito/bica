# Agent tools

The agent works through tools. It gives every call a short summary of what it is for, so the transcript reads as a list of intentions.

- Read, write, edit, and bash work in the session's workspace. Read also shows images to the model.
- Web search and fetch go through [Exa](https://exa.ai). They work without a key up to a low limit, which a free key in Settings → Tools raises. A YouTube link returns the video's transcript.
- The terminal tools share the workspace's terminals with you ([terminals.md](./terminals.md)).
- The session tools start, read, message, and watch other sessions ([orchestration.md](./orchestration.md#the-session-tools)).
- `schedule` saves a prompt that fires later ([schedules.md](./schedules.md)).
- `ask` puts questions to you on a form ([requests.md](./requests.md#forms)).
- Connected apps, such as Gmail, are reached through Composio, and ask before they change anything ([connectors.md](./connectors.md)).
- MCP servers bring tools of their own, which run without asking ([mcp.md](./mcp.md)).

## Code mode

Code mode, the `codemode` tool, runs a short JavaScript script that calls the other tools. The model uses it to run calls in parallel, chain them, and filter big output, since only what the script returns or prints reaches the model. It is Pi Durable's own: each call in a script is still a tool call, and a script survives a restart.

- Scripts can call every tool but `ask`, whose card needs a call of its own.
- MCP tools, and Composio's search, can only be called from scripts. This keeps their descriptions out of the prompt, so a server with a hundred tools costs nothing until it's used.
- Scripts can also call classifier models, which answer yes or no, pick a label, or give a score. That makes it cheap to go through many items and read only the few that matter.

## Sources

- Exa's [keyless access](https://exa.ai/docs/reference/exa-mcp), for the web without a key.
- Pi Durable's [`codemode`](https://github.com/earendil-works/pi/tree/main/packages/durable).
- The [web search benchmark for coding agents](https://github.com/openbenchmarks-labs/web-search-for-coding-agents), where Exa leads search and fetch.
- Parallel's [Search MCP](https://docs.parallel.ai/integrations/mcp/search-mcp), for tools that take lists of queries and pages.
