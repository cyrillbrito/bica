# Setup

The setup is what a new user sees first: three steps, one at a time, that end on the home page ready for a first prompt. It opens instead of the home page while no provider is connected.

- Model: Claude, OpenAI, and Google Gemini first, then a searchable list of every other [provider](./models.md#providers). Each offers a plan sign-in, an API key, or both.
- Web search: recommends a free Exa key. Search works without one, up to a low limit ([tools.md](./tools.md)).
- Project: suggests repos worked in lately, opens the folder browser, or makes a new project next to your other code. See [projects.md](./projects.md).

Every step saves as it's answered and can be skipped. Leaving on the last step is remembered on the device, so the setup doesn't open by itself again. Without a provider, the home page then shows Finish setup above the composer. Settings → Server opens it at any time.

Everything else, such as Rex, connected apps, and bots, is explained where it's used, since people skip tours and forget what they said.

## What it suggests

Repos come from the usual code folders in your home, such as `~/code` and `~/Developer`, up to two folders deep, ordered by last commit or checkout. The rest of the home isn't searched: it is slow, and macOS asks for permission to look in Documents or Desktop.

Google has no sign-in because it [doesn't allow Antigravity's in other apps](https://antigravity.google/docs/faq) and suspends accounts for it.

## Sources

- NN/g on [tutorials and contextual help](https://www.nngroup.com/articles/onboarding-tutorials/), for asking only what's needed.
- Octant's [first run](https://octant.sh/docs/get-started/first-run), for optional steps that end on the composer.
