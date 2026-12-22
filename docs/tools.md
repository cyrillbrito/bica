# Agent tools

The agent works through tools. Every call carries a short summary of what it is for, so the transcript reads as a list of intentions. The one exception is `codemode` on models that write its script as raw text, such as GPT-5. What the agent is told about using tools is in [system-prompt.md](./system-prompt.md).

- Read, write, edit, and bash work in the session's workspace. Read also shows images to the model. Any image a tool returns is shrunk to fit the model's limits. Artifacts are made with write and edit ([artifacts.md](./artifacts.md)).
- Web search and fetch go through Exa, once its key is set ([models.md](./models.md#providers)). Both take a list and run it in one call. Fetch caps the page text it returns, split between its URLs, and one failed page doesn't fail the others. A YouTube link returns the video's transcript, which Exa sometimes translates to English.
- Terminal tools share the workspace's terminals with you ([terminals.md](./terminals.md)).
- The session tools start, read, message, stop, and watch other sessions ([orchestration.md](./orchestration.md#the-session-tools)).
- `schedule` saves a prompt that fires later, once or on a repeat ([schedules.md](./schedules.md)).
- Composio's tools reach your connected apps, mostly from code mode. Calls that change something wait for your approval ([connectors.md](./connectors.md)).
- MCP tools come from the servers you enable in Settings. They run only through code mode, without approval cards ([mcp.md](./mcp.md)).

## Code mode

Code mode, the `codemode` tool, runs a short JavaScript script that calls the other tools, so the model can run them in parallel, chain them, and filter big output. Only what the script prints reaches the model. It is Pi Durable's code mode: each call in a script is a tool call of its own, and a script survives a restart.

- Scripts can call every tool but `ask`, which ends the run.
- Some tools are only for scripts and stay out of the prompt, such as Composio's search, which the `connectors` prompt section explains. MCP tools are found with `searchTools`, `describeTool`, and `describeNamespace`.
- MCP results come back with an error flag that scripts must check. An interrupted MCP call is not replayed, since its effects are unknown.
- Scripts can call classifier models, which answer typed yes/no, choice, or score questions fast and cheaply. That makes it cheap to label many items and read only the flagged ones.

## Asking you

`ask` puts a form to you: one to eight questions, each a choice among options, free text, or a [secret](./requests.md#secrets). Its description tells the agent to align with you before building anything that isn't small and clear, mostly with choices that put its own pick first. It is a [request](./requests.md), so it can be answered hours later from another device.

- By default the form is posted: it stays open on its card while the agent carries on, and your answers reach it later as a prompt. With `wait`, the agent's turn ends instead, and typing in the composer answers too. See [Posted and waiting](./requests.md#posted-and-waiting).
- Number keys pick options in the newest open form, and ⌘↵ sends it.
- Once answered, the card folds into one row.

## Sources

- Pi Durable's [`codemode`](https://github.com/earendil-works/pi/tree/main/packages/durable).
- Exa's [`web_fetch_exa`](https://github.com/exa-labs/exa-mcp-server/blob/main/src/tools/webFetch.ts) and Parallel's [Search MCP](https://docs.parallel.ai/integrations/mcp/search-mcp), which take lists of URLs and queries.
- The [web search benchmark for coding agents](https://github.com/openbenchmarks-labs/web-search-for-coding-agents), where Exa leads search and fetch.
