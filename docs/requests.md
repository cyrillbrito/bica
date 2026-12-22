# Requests

A request is something a session waits on you for, shown as a card in the transcript: the agent's [form](./tools.md#asking-you), or an [approval](./connectors.md#approvals) for a call to a connected app. Every kind works the same way, so a new kind only adds its card and what its answer does.

Nothing waits in memory. A request lives in the session's stored state, so it survives a refresh, a restart, and switching devices, and the agent costs nothing while it waits. The session shows Waiting for you while it is idle with a request open ([sessions.md](./sessions.md#status)). Your answer comes back as a prompt, and the agent picks up from there.

## Posted and waiting

A request either waits, ending the run, or is posted, letting the agent carry on.

A posted form stays open until you send or dismiss it on its card. Runs, notes, messages from other sessions, your own prompts, and compactions leave it open, so an orchestrator can post one and keep hearing from its child sessions. While any is open, a strip above the composer names it, and Show scrolls to its card, or opens it right there when the card is too far back to be loaded. Sending queues the answers behind the current run, and dismissing tells the agent you closed it unanswered.

The next thing you do answers a waiting request:

- A form takes its card, or a prompt typed in the composer.
- Other requests take only an answer on their card. The server turns your choice into what the agent reads, such as an approved call's result.
- Notes and messages from other sessions leave it open, since only you can answer.
- Your next prompt or answer closes it, and so does a compaction that summarizes it. Recent ones stay open. Answering one of several open requests closes the rest.
- Writing something else leaves an approval unanswered: the call doesn't run, and the agent was told so when it asked.

Once answered, a card folds into one row: a check for a yes or an answer, a cross for a no or a dismissal, nothing for one nobody answered. The row opens to what was asked and answered.

Only you answer. Requests the agent can't make itself, such as approvals, come from the code around a tool, never from a tool the model calls.

## Secrets

A form's secret field takes an API key, a token, or a password that the agent must never see. It is masked, and password managers are kept away from it. The value goes from the card to the server apart from the other answers, and is saved under the environment variable the agent named, in the data folder's `secrets.json`, readable only by your user. The agent reads "Saved as $NAME", and the transcript keeps the same.

- Every `bash` command the agent runs gets each saved secret as its variable. Terminals don't, since Rex starts their shells, so the agent writes a secret into a project's `.env` from `bash`, through the variable.
- Before any tool's output reaches the model, each saved value is replaced by `[secret $NAME]`, so printing one by accident hands the agent only its name. A value split across two chunks of streamed output slips through.
- Saving a name again replaces its value.

This keeps secrets out of the transcript and the model's context, which is where pasted keys usually leak. It is not a wall: an agent that runs commands can still find a way to send a value somewhere.

## Adding a kind

- A tool keeps its request in its result's details under `request`, with a `kind`, and ends the run with `control: { terminate: true }`. Its result tells the model the answer comes in the next message.
- The browser draws the card. The frame every card shares is `packages/client/src/requests/RequestCard.tsx`.
- A kind whose answer needs the server registers an `onAnswer` handler in `packages/server/src/sessions/requests.ts`, which returns the text the model reads.
- Posted forms are the one kind that doesn't end the run. They are kept in the `bica.forms` document, which decides whether they are open, instead of their place in the transcript.

## Sources

- Claude Code's `AskUserQuestion`: mostly 2 to 4 options with a trade-off each, the recommendation first, an own answer always possible, and questions that stand on their own: https://code.claude.com/docs/en/agent-sdk/user-input
- Anthropic's prompting guidance for current Claude models: plain "use this tool when" wording instead of CRITICAL or MUST, which now overtriggers: https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/claude-4-best-practices
- Claude Code's `defer` permission decision: a headless session stops at a tool call, keeps its transcript, and resumes once the caller has the answer.
- The AI SDK's tool approvals and OpenAI's Agents SDK interruptions: the run ends with the request, and the answer is added to the history before the next one.
- MCP's elicitation and its multi round-trip requests, which Composio's approvals follow: accept, decline, or cancel, and a held call is repeated with the answer. Its form fields (text, number, yes or no, single and multiple choice) shaped the first field types, later cut to choice, text, and secret, and its rule that secrets never go through a form shaped their separate path: https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation
- Grok Bot's approval cards, question widgets, and secure secret card, where a saved value is never shown to the bot or read back: https://docs.grok.com/grok-bot/vault
- OpenClaw's `secrets` tool, which asks for a credential by name and gives the agent only a reference to it: https://docs.openclaw.ai/tools/secrets
- T3 Code's `request_secret` card and hushbox's `request_secret`: the agent learns where a secret went, never its value, and typing near the card never reaches the composer: https://github.com/pingdotgg/t3code/pull/15907, https://github.com/division-software/hushbox
