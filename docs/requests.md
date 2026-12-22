# Requests

A request is something a session waits on you for, shown as a card in the transcript. There are two kinds: a form with the agent's questions, and an approval for a call to a [connected app](./connectors.md#approvals).

Nothing waits in memory. A request is stored with the session, so it survives a restart, and you can answer it hours later from another device. The agent costs nothing meanwhile. Your answer comes back as a prompt, and the agent picks up from there.

## Forms

The agent puts a form to you with its `ask` tool. Each question is a choice among a few options, free text, or a secret. The agent is told to ask before it builds anything that isn't small and clear, and to put its own pick first.

A form is posted or waiting:

- A posted form stays open while the agent carries on with what doesn't need it. Other prompts, notes, and runs leave it open, until you send it or dismiss it. A strip above the composer reminds you of it.
- A waiting form ends the run. You answer on the card, or by typing in the composer.

## Approvals

An approval always ends the run, and takes an answer only on its card. If you write something else instead, the call doesn't run. The code around a tool makes the approval, never the model, so an agent can't skip it.

Only you can answer a request. Notes and messages from other sessions leave it open. A fork shows what its parent asked, forms and approvals alike, but can't answer it and doesn't wait on it. Once answered, the card folds into one row.

## Secrets

A form can ask for an API key, a token, or a password that the agent must never see. The value goes from the card straight to the server, which saves it under the name of an environment variable. The agent only reads "Saved as $NAME".

- Every `bash` command the agent runs gets your saved secrets as variables. Terminals don't, since [Rex](./terminals.md) starts their shells.
- If a tool prints a saved value, the model sees its name in place of the value.

This keeps secrets out of the transcript and the model's context, where pasted keys usually leak. It is not a wall: an agent that runs commands can still find a way to send a value somewhere.

## Adding a kind

A form is kept in a document of its own, `FormsDoc`. Any other tool keeps its request in its result and ends the run. The browser draws the card in the shared frame, `packages/client/src/requests/RequestCard.tsx`. If the answer needs work on the server, such as running an approved call, the feature registers a handler in `packages/server/src/sessions/requests.ts` that returns what the model reads.

## Sources

- Claude Code's [`AskUserQuestion`](https://code.claude.com/docs/en/agent-sdk/user-input): a few options with a trade-off each, the recommendation first, and always room for your own answer.
- The AI SDK's tool approvals and OpenAI's Agents SDK: the run ends with the request, and the answer joins the history before the next one.
- [MCP's elicitation](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation): the rule that secrets never go through an ordinary form.
- [Grok Bot](https://docs.grok.com/grok-bot/vault), [OpenClaw](https://docs.openclaw.ai/tools/secrets), and [T3 Code](https://github.com/pingdotgg/t3code/pull/15907): the agent learns where a secret went, never its value.
