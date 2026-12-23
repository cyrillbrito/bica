# Website

The website at bica.sh is the `site` package: a home page in Astro, and the user docs at `/docs` in Starlight. The coffee cup with a face lives only here, since the app has no mascot.

## User docs

These are for people who use Bica, not people who build it. When a feature changes in `docs/`, update its page here too. The sidebar, in `packages/site/astro.config.mjs`, goes from Start here through what everyone uses daily to one page per feature, setup, and reference.

Write and review every page with the [humanizer skill](../.agents/skills/humanizer/SKILL.md) and its section on these docs: purpose first, the UI's own labels, no internals, about 300 words.

Use one picture per spot:

- A D2 diagram for a flow or a state the UI doesn't show. Give it a `title`, and keep it small enough for a phone.
- A demo for one small piece of UI worth trying: a real component from the client with made-up data, from `packages/site/src/demos/`.
- A screenshot for a whole screen. `packages/site/scripts/screens.sh` takes them all from the dev app on test data, so run it after a UI change.

Keep MDX comments on one line. The formatter skips `.mdx` files, since it breaks JSX inside them.

## Commands

- `bun run dev:site` serves it on port 3144, and `bun run build:site` builds it.
- `bun run --cwd packages/site links` checks every internal link after a build.
- `bun run --cwd packages/site pdf` prints the docs to one PDF.
- `bun run deploy:site` builds, checks the links, and uploads to Cloudflare. Run `bunx wrangler login` once first.

## Analytics

The site counts visits in the app's PostHog project ([telemetry.md](telemetry.md)), to show whether readers go on to install Bica. A build without `PUBLIC_POSTHOG_KEY` has no PostHog script; the `site` workflow sets it and `PUBLIC_POSTHOG_HOST` from the repo variables `POSTHOG_KEY` and `POSTHOG_HOST`.

- It runs in [cookieless mode](https://posthog.com/docs/libraries/js/persistence), so it needs no cookie banner. PostHog drops those events until the project turns on cookieless tracking, under Settings → Project → Web analytics.
- Visitors with Do Not Track or Global Privacy Control on don't load the script, since PostHog's `respect_dnt` does nothing in cookieless mode.
- There are no replays. Besides page views and clicks, it sends `install_command_copy` and `github_link_click` ([PostHog.astro](../packages/site/src/analytics/PostHog.astro)).
- On bica.sh the page sends to `/relay`, and the Worker forwards it with the visitor's IP, which cookieless mode needs to tell visitors apart. `astro dev` has no Worker, so it sends to PostHog directly.

## Deploy

The site is static files on a Cloudflare Worker, set up in `packages/site/wrangler.jsonc`. The `site` workflow deploys it on every push to `main` that touches the site or the client, whose components the demos use.

The workflow is skipped until the repo has the `CLOUDFLARE_ACCOUNT_ID` variable and the `CLOUDFLARE_API_TOKEN` secret, made from Cloudflare's "Edit Cloudflare Workers" template. The `bica.sh` zone must be on the same account.
