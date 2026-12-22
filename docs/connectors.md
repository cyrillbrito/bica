# Connected apps

Connected apps let the agent read and act on your own apps, such as Gmail, Slack, or GitHub. [Composio](https://composio.dev) handles the sign-ins and holds the tokens, so Bica never sees them. [MCP servers](./mcp.md) are separate: you run those yourself, and they don't ask before changing something.

## Setting it up

Settings → Tools → Connected apps asks for an API key from a developer project on [Composio's platform](https://platform.composio.dev). The free plan is enough. Keys from Composio Connect, its consumer product, don't work.

Connect app then searches Composio's catalog and opens the app's sign-in page. The agent can also send you a sign-in link when it needs an app you haven't connected.

An app can be connected more than once, such as a personal and a work Gmail. A call to an app with several accounts must name one, so the agent never quietly picks the wrong one.

## Approvals

Reads run at once. Anything that creates, updates, or deletes waits on an approval card, which ends the run ([requests.md](./requests.md)).

- The card leads with the agent's plain description, such as "Label 4 newsletters Reading", with the raw call folded below. A call without a description is refused.
- Approve runs the call, and the agent reads the result in its next prompt. Deny tells the agent no.
- Always approve stops asking for that tool on that account. A delete never offers it.
- A script can't wait for a card, so the agent has to make such a call on its own, where you can see it.

Composio says whether a tool reads or writes, and that is its best guess. A write wrongly marked as a read would run without asking.

## What the agent is told

The prompt names your connected apps, as they were when the session started or last compacted, and explains Composio's tools. These are general ones, to search for a tool and run it, instead of one tool per app action. That keeps their cost in the prompt small, whatever you connect.

Two rules are Bica's own. The agent prefers what can be undone, such as a draft over a send. And it sends only when you said what to send and to whom: "handle my inbox" isn't enough.

Composio's remote workbench is switched off, since scripts there could slip past approvals. The agent also can't remove an account, which would do the same. The code is in `packages/server/src/connectors/`.

## Sources

- Composio's [agent skill](https://github.com/ComposioHQ/composio/tree/next/skills/composio), and its docs on [tool hints](https://docs.composio.dev/docs/governance/tool-hints) and [approvals](https://docs.composio.dev/docs/governance/approvals), a feature it calls experimental.
- Grok Bot's rule never to send unasked.
