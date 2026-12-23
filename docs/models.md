# Providers and models

A provider is where models come from. You connect one in Settings → Providers, with a plan such as Claude Max or ChatGPT Plus, or with an API key. Bica uses only what you connect there, never environment variables or other apps' logins, so it can't use an account you don't see listed. Until one is connected, a new user starts in the [setup](./setup.md).

A new key is checked with its provider before it's saved, for free, mostly by listing models. Only a clear refusal stops it. Some providers show that list to anyone or have none, so a mistyped key for those, such as Hugging Face or Azure, still fails on the first prompt.

Plans are meant for the provider's own apps, so a provider may refuse Bica at any time. A ChatGPT plan can sign in two ways, and [voice](./voice.md#what-it-needs) needs the older one, OpenAI Codex (legacy).

Keys for tools are in Settings → Tools instead: Exa's for the web, and Composio's for [connected apps](./connectors.md).

## The order

Settings → Providers lists what's connected in the order models come from it, and Use first moves a provider or an account to the top. A model more than one provider offers, such as Claude Opus through Anthropic and OpenRouter, comes from the first of them. Requests never move to another provider on their own, since that would lose the earlier thinking and the prompt cache, and could move from a plan to paying per token.

## Which model does what

- The default model starts new sessions. If you connect a provider and nothing you had could reach that model, one of the new provider's becomes the default.
- The fast model writes session titles and [commit messages](./git.md#commit-messages). Without one, titles are the prompt's first words, and you write the messages.

Settings → Models sets both, and which models the picker offers. `PI_MODEL` and `PI_FAST_MODEL` in the environment fill in until you pick.

The picker in a session also sets the effort, for models that have it. If a session's model can't be reached any more, the next prompt moves it to the same model through another provider, or else to the default model.

A model several providers offer is listed once, under the first in the order. Picking it adds a Via select: each provider, and for a plan with more than one account, Auto and each account by its email. A picked account is tried first for that session while it has room. The chip names the provider when it isn't the first one. Models match across providers by id, without the vendor prefix, Bedrock's region and version, or the date (`packages/shared/src/models.ts`).

## More than one account

You can sign in to a plan more than once, with different accounts. Each request goes to the first account that isn't near its limits, and moves on when one runs out or loses its sign-in. You set the order. A switch resends the conversation at full price once, since accounts don't share a prompt cache.

The Bica menu at the foot of the sidebar shows how much of each account is spent, and when the limits of the one in use reset.

## When a sign-in expires

If no other account can take the request, the transcript shows Sign in again. It runs the sign-in right there and then resends the turn. The account also shows as Expired in Settings → Providers.

## Sources

- [opencode-auth-load-balancer](https://github.com/owjs3901/opencode-auth-load-balancer), for accounts that take turns.
- affectUI's [Usage Meter](https://www.affectui.com/components/usage-meter) and [Model Picker](https://www.affectui.com/components/model-picker), and the [LobeHub](https://github.com/lobehub/lobe-icons) provider logos.
