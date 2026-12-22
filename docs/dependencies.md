# Dependencies

Few packages, each version written once, updates that a check can verify.

- Add a package only when Bun or the browser can't do the job in a few lines, and no package here already does it. Remove one nothing imports.
- The root `package.json` has one catalog. A package goes there, written `"catalog:"`, when two or more workspace packages use it or its family releases together (Pi, Solid, Tailwind, Vitest, UI SDK).
- Carets by default. Pin exactly only where an update changes what a check compares or what Bica restyles: UI SDK (a beta), Playwright and Vitest (screenshots), the BoardUI twins and checkers in `ui-lab` (parity and axe), and Pierre (restyled through CSS variables). Add the reason here for any new pin.

## Updating

`bunfig.toml` skips releases younger than a day, except the Pi family: new models arrive through `pi-ai`, and its packages pin each other exactly, so they all install on release day.

1. Run `bun outdated --recursive`, raise the ranges, and `bun install`.
2. Read the changelogs of Pi, Solid, Pierre, and any major jump.
3. Run `bun run checks`, `bun run test:ui`, `bun run build`, and `bun run build:site`. The builds catch breaks the type-check misses, such as a renamed icon.

A package that breaks a check stays on its last good version, with the reason in the commit message.
