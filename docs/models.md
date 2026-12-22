# Providers and models

Providers are where models come from. Settings → Providers connects any provider pi-ai knows, with pi-ai's names and sign-in options. Settings → Models then picks which model does what.

## Providers

Connect a provider with a plan sign-in, such as Claude Max or ChatGPT Plus, or with an API key. Plans are meant for the provider's own apps, so they may refuse Bica at any time. Keys and sign-ins come only from Settings, never from environment variables or other apps' logins, so Bica never uses an account it doesn't list. Until one is connected, a new user starts in the [setup](./setup.md).

When a plan's sign-in expires or is revoked and no other account can take the request, the transcript asks you to sign in again:

- Sign in again runs the sign-in right there and resends the turn once it's done. Retry is for a sign-in made elsewhere.
- In Settings → Providers the account shows Expired. Every plan account has Sign in again, which replaces its sign-in without signing out.
- The server learns a sign-in expired from the failed request and keeps that only in memory, so after a restart the next request finds out again.
- Saved errors from earlier runs get the same explanation, with the original error under Full response. The server log keeps the provider's full error.
- A temporary refresh failure keeps its original error so it can be retried.

A ChatGPT plan can sign in two ways: Sign in with ChatGPT under OpenAI, or the older OpenAI Codex (legacy). [Voice calls and dictation](./voice.md) need the legacy one.

Exa isn't a model provider, so its card, Web access, sits in Settings → Tools, shown whether or not it's set up. Its key raises the limit on the agent's web search and fetch, which work without one ([tools.md](./tools.md)), and the free plan is enough. Composio's key isn't here either: it goes in Connected apps, also in Settings → Tools ([connectors.md](./connectors.md)).

## More than one account

Add provider offers a signed-in plan again as Another account. Each request goes to the first account not near its limits, and moves to the next when one runs out or loses its sign-in. Use first sets the order. A switch resends the conversation once, since accounts don't share a prompt cache. The Bica menu at the foot of the sidebar shows how much of the account in use is spent, and opens to every account's limits ([layout.md](./layout.md)).

## Which model does what

- The default model starts new sessions. `PI_MODEL` fills in until one is picked. When you connect a provider and none so far reaches that model, one of the new provider's models becomes the default.
- The fast model writes session titles and [commit messages](./git.md#commit-messages). `PI_FAST_MODEL` fills in. Without one, titles are the prompt's first words.

## The picker

The Model picker card in Settings chooses which models the picker offers. The picker lists them by name, with a Thinking switch and an Effort choice where a model has them. Point at a model to see its context size and list price. A pick in a session applies to that session only.

When no sign-in reaches a session's model any more, the next prompt moves it to the same model through another provider, or else to the default model. With neither signed in, the prompt is refused with what to connect.

The picker's button shows a short name, such as Opus for Claude Opus 4.5. Only the newest version gets it, so an older Opus keeps its full name.

## Sources

- [opencode-auth-load-balancer](https://github.com/owjs3901/opencode-auth-load-balancer) for accounts that take turns.
- [LobeHub Icons](https://github.com/lobehub/lobe-icons) for the provider logos.
- affectUI's [Usage Meter](https://www.affectui.com/components/usage-meter) for the meters, and [Model Picker](https://www.affectui.com/components/model-picker) for the picker.
