# Connected apps

Connected apps let the agent read and act on your own apps, such as Gmail, Slack, or GitHub. [Composio](https://composio.dev) handles the sign-ins and tokens, and Bica never sees them. Every session with code mode can use them once a Composio key is saved.

Local programs and services reached through MCP are separate, and have no approvals ([mcp.md](./mcp.md)).

## Setting it up

Connected apps, in Settings → Tools, asks for a Composio project API key, which Save checks first. The key comes from a developer project on [Composio's platform](https://platform.composio.dev), under Settings → API Keys, and starts with `ak_`. The free plan is enough. Keys from Composio Connect, its consumer product, don't work, and apps connected there don't show in Bica.

The card then lists your apps with their status:

- Connect app searches Composio's catalog and opens the app's sign-in page.
- Disconnect removes the app and revokes its access.
- Remove key forgets the key.

The agent can also send a sign-in link in the chat when it needs an app that isn't connected.

## More than one account

An app can be connected more than once, such as a personal and a work Gmail: Connect app again and sign in with the other account. Each gets its own row, with the address or name it signed in as.

The prompt names each app's accounts, such as "Gmail (ana@example.com, ana@work.example)". A call to an app with several accounts must name one, or it fails and lists the choices, so the agent never quietly picks the wrong one. An approval card shows which account the call runs on.

The agent can list accounts and make sign-in links, but not remove accounts, since a script would skip approval. Disconnect in Settings removes one.

## What the agent sees

The system prompt names the apps connected when the session started or last compacted, such as "Connected apps: Gmail, GitHub." An app connected later shows after the next compaction, so the prompt cache holds. The same section explains Composio's tools and the rules for using them, taken from Composio's own `composio` skill. Bica adds two:

- Prefer what can be undone: trash over delete, archive over delete, a draft over a send.
- Send only when you named what to send and to whom. "Handle my inbox" is not an ask, and replying is sending.

The tools are Composio's general ones, not one per app: search tools, get schemas, manage connections, and run app tools. The first three are reads, so the agent calls them only from [code mode](./tools.md#code-mode) scripts, and their schemas stay out of the prompt. This keeps Composio's prompt cost under a thousand tokens instead of about 3,700.

The tool that runs app tools, `composio_multi_execute_tool`, is also a plain tool. The agent reads from a script, keeping only the fields it needs, and calls the tool directly for anything that changes something, so each write gets its own approval card. Composio's remote workbench and bash are off, since scripts there could slip past approvals.

## Approvals

Composio hints whether each tool reads, creates, updates, or deletes. Bica asks before every tool that creates, updates, or deletes, using Composio's approval feature, which Composio marks experimental.

- Reads run at once.
- A send, post, or edit ends the turn on an approval card, a [request](./requests.md), and the session shows Waiting for you. One call with several actions gets one card.
- Each action on the card leads with the agent's plain description, such as "Label 4 DEGIRO and Revolut emails Finance/Bank", then the app, action, and account, with the raw arguments folded. A call held for approval without a description fails and asks the agent to call again with one.
- Approve runs the call, and the agent reads your choice and the result in its next prompt. Deny tells the agent no. Always approve stops asking for that tool on that account until Bica's Composio session changes.
- A delete waits on a red card, without Always approve.
- Writing to the session instead of answering leaves the card unanswered, and the call doesn't run.
- A code mode script can't wait, so a call from one that needs approval fails and tells the agent to make it as a tool call.
- A [scheduled](./schedules.md) run waits on its card like any session.

Hints are Composio's best guess. Always approve is the way out of a wrongly gated read. A write wrongly hinted as a read would run without asking.

Cards survive a restart and can be answered hours later. Approve runs the call again from what the card kept, since Composio's held call may have expired.

The code is in `packages/server/src/connectors/`.

## Sources

- Composio's [`composio` skill](https://github.com/ComposioHQ/composio/tree/next/skills/composio), its references for Platform and errors in particular.
- Composio's [configuring sessions](https://docs.composio.dev/docs/configuring-sessions), [tool hints](https://docs.composio.dev/docs/governance/tool-hints), [approvals](https://docs.composio.dev/docs/governance/approvals), and its [agent skill](https://github.com/ComposioHQ/composio/blob/next/skills/composio/SKILL.md), which says an app with its own agent loop uses sessions and a project key, and to reuse one session.
- Grok Bot's rule never to send unasked: a send needs the user to name the message and the recipient.
- Pi Durable's deferred, script-only tools, the way it reaches an MCP server's tools from code mode.
