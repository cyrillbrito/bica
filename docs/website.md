# Website

The website at bica.sh is the `site` package: an Astro home page, and the user docs at `/docs` built with Starlight. It is static, served by Cloudflare, with a Worker only for `/relay/*`, which forwards analytics to PostHog ([analytics](#analytics)).

## Home page

`packages/site/src/pages/index.astro`, with its parts in `packages/site/src/home/`. It uses the app's palette, fonts, and logo, and shares Starlight's light and dark setting. The coffee cup with a face lives only here; the app has no mascot.

## User docs

The docs are for people who use Bica, not people who build it. `docs/` is the agents' manual and the source of facts; the site turns it into something a newcomer can follow. When a feature changes in `docs/`, update its page here too.

The sidebar, in `packages/site/astro.config.mjs`, reads top to bottom:

- Start here: what Bica is, install, first run, how it works, the phone, and a FAQ.
- Basics: what everyone uses daily, one page each.
- Features: one page per feature, a little deeper.
- Set up and Reference: providers, settings, updating, and lookup pages.

Write and review every page with the [humanizer skill](../.agents/skills/humanizer/SKILL.md) and its section on Bica's user docs: purpose first, the UI's labels, no internals, about 300 words, one home per fact.

Pick one picture per spot:

- A D2 diagram for flows, parts, and states the UI doesn't show. Give every fence a `title`, keep to about seven boxes and at most three actors in a sequence, so it fits a phone. `packages/site/src/d2/shared.d2` holds the shared classes.
- A demo for one small piece of UI worth trying: a real component from `packages/client/src` with demo data from `packages/site/src/demos/<name>.demo.tsx`, placed with `<Demo name="..." />`.
- A screenshot for a whole screen. `packages/site/scripts/screens.sh` shoots the dev app on test data into `packages/site/src/assets/screens/`, and `screens.txt` lists every shot so all can be retaken after a UI change.

Keep MDX comments on one line. Oxfmt skips `.mdx` files, since it breaks JSX inside them.

## Commands

All run in `packages/site/`, or from the root with `bun run --cwd packages/site <script>`.

- `bun run dev` serves it on port 3144, and `bun run build` writes `packages/site/dist`.
- `bun run links` checks every internal link and anchor in `dist` after a build.
- `bun run pdf` prints the whole docs site to one PDF in `packages/site/dist-pdf`.
- `bun run deploy`, or the root's `bun run deploy:site`, builds, checks the links, and uploads to Cloudflare with Wrangler.

## Analytics

The site counts visits in the app's PostHog project ([telemetry.md](telemetry.md)), to show whether readers go on to install Bica. A build without `PUBLIC_POSTHOG_KEY` has no PostHog script; the `site` workflow sets it and `PUBLIC_POSTHOG_HOST` from the repo variables `POSTHOG_KEY` and `POSTHOG_HOST`.

- It runs in [cookieless mode](https://posthog.com/docs/libraries/js/persistence), so it needs no cookie banner. PostHog drops those events until the project turns on cookieless tracking, under Settings → Project → Web analytics.
- Visitors with Do Not Track or Global Privacy Control on don't load the script, since PostHog's `respect_dnt` does nothing in cookieless mode.
- There are no replays. Besides page views and clicks, it sends `install_command_copy` and `github_link_click` ([PostHog.astro](../packages/site/src/analytics/PostHog.astro)).
- On bica.sh the page sends to `/relay`, and the Worker forwards it with the visitor's IP, which cookieless mode needs to tell visitors apart. `astro dev` has no Worker, so it sends to PostHog directly.

## Deploy

`packages/site/wrangler.jsonc` deploys the site as static assets on a Cloudflare Worker named `bica-site`, on the custom domain `bica.sh`. The Worker takes `PUBLIC_POSTHOG_HOST` from the deploy's environment, not from `packages/site/.env`.

- The `site` workflow deploys on every push to `main` that touches the site, the client's source (demos import it), or the lockfile.
- It stays skipped until the repo has the `CLOUDFLARE_ACCOUNT_ID` variable and the `CLOUDFLARE_API_TOKEN` secret, made from Cloudflare's "Edit Cloudflare Workers" template. The `bica.sh` zone must be on the same account.
- From a machine, run `bunx wrangler login` once, then `bun run deploy:site`.
