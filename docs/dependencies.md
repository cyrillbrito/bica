# Dependencies

Few packages, each version written once, and updates that a check can verify.

- Add a package only when Bun or the browser can't do the job in a few lines, and no package here already does it. Remove one that nothing imports.
- A package that two or more workspace packages use, or whose family releases together, goes in the root `package.json`'s catalog, and each package asks for `"catalog:"`.
- Use carets. Pin an exact version only where an update changes what a check compares or what Bica restyles: UI SDK (a beta), Playwright and Vitest (screenshots), the BoardUI twins and checkers in `ui-lab`, Pierre (restyled through CSS variables), and Bombadil (a new release may explore or judge differently). Add the reason here for any new pin.

## Updating

`bunfig.toml` skips releases younger than a day, except Pi's: its packages pin each other exactly, and new models arrive through them.

1. Run `bun outdated --recursive`, raise the ranges, and `bun install`.
2. Read the changelogs of Pi, Solid, Pierre, and any major jump.
3. After a Pi update, bring [the default models](./models.md#the-default-models) up to date. A test fails when one of them is gone.
4. Run `bun run checks`, `bun run test:ui`, `bun run build`, and `bun run build:site`. The builds catch breaks that the types miss, such as a renamed icon.

A package that breaks a check stays on its last good version, with the reason in the commit message.

## Bun

`engines` sets the oldest Bun, and each `setup-bun` step in CI pins the same exact one, which releases build `bica` with. So does `packages/bombadil/Dockerfile`. Raise them together.

`bun lint` and `bun fmt` read `oxlint.config.ts` and `.oxfmtrc.json`, and follow oxlint and oxfmt because of those names. `lint/toolchain.test.ts` keeps those tools and Prettier out, and the Bun pins in step.

Vite, Vitest, Astro, Tauri, and Wrangler stay on Node. Under `bun --bun` they were barely faster, or built a different bundle.

## Skills for agents

`bunx skills add <owner/repo> -a codex -y` adds a skill for agents that work on this repo. `-a codex` keeps it in `.agents/skills` alone, with no `.claude/` link. The CLI records it in `skills-lock.json`, so commit both. `bunx skills update -p` updates them.
