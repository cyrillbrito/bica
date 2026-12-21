# Requests

A request is something a session waits on you for, shown as a card in the transcript: the agent's [questions](./tools.md#asking-you), or an [approval](./connectors.md#approvals) for a call to a connected app. Every kind works the same way, so a new kind only adds its card and what its answer does.

## How a request waits

The tool that makes a request ends the run. The request lives in the transcript, not in memory, so it survives a refresh, a restart, and switching devices, and the agent costs nothing while it waits. The session shows Waiting for you ([sessions.md](./sessions.md#status)).

Your answer comes back as the next prompt, and the agent picks up from there.

- A question takes a typed answer, from its card or the composer.
- Other requests take only an answer on their card. The server turns your choice into what the agent reads, such as an approved call's result.
- Notes and messages from other sessions leave a request open, since only you can answer it.
- Your next prompt or answer closes it, and so does a compaction. Answering one of several open requests closes the rest.
- Writing something else leaves an approval unanswered: the call doesn't run, and the agent was told so when it asked.

Once answered, a card folds into one row: a check for a yes or an answer, a cross for a no, nothing for one nobody answered. The row opens to what was asked and answered.

Only you answer. Requests the agent can't make itself, such as approvals, come from the code around a tool, never from a tool the model calls.

## Adding a kind

- A tool keeps its request in its result's details under `request`, with a `kind`, and ends the run with `control: { terminate: true }`. Its result tells the model the answer comes in the next message.
- The browser draws the card. The frame every card shares is `packages/client/src/requests/RequestCard.tsx`.
- A kind whose answer needs the server registers an `onAnswer` handler in `packages/server/src/sessions/requests.ts`, which returns the text the model reads.

## Sources

- Claude Code's `defer` permission decision: a headless session stops at a tool call, keeps its transcript, and resumes once the caller has the answer.
- The AI SDK's tool approvals and OpenAI's Agents SDK interruptions: the run ends with the request, and the answer is added to the history before the next one.
- MCP's elicitation and its multi round-trip requests, which Composio's approvals follow: accept, decline, or cancel, and a held call is repeated with the answer.
- Grok Bot's approval cards and question widgets: a widget ends the turn, and a card in a chat you started waits for you without a timer.
