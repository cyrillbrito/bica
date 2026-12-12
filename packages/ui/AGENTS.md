# @bica/ui

Bica's component library: BoardUI's look and UI SDK's behavior, on Solid 2. Every shared component the app draws comes from here; `packages/client/src/ui/` keeps only what holds app state. The components and their behavior tests live here; their stories, screenshots, and the comparison with BoardUI live in [packages/ui-lab](../ui-lab/AGENTS.md), which judges them. Read the root `AGENTS.md` first; this file covers what differs here.

## Docs

- [docs/components.md](docs/components.md): what exists, what each wraps from UI SDK and follows from BoardUI, where they differ, and the shared looks to reuse. Read before building a component.
- [docs/design.md](docs/design.md): BoardUI's design under this package's tokens. Read before styling one.

## The goal

An agent builds a component and proves it works without a person checking each step. A component is done when:

- its stories match BoardUI's real component in every state, by the lab's parity suite: computed styles, everything that paints, and the accessibility tree,
- its stories draw without errors or Solid warnings and pass axe, by the lab's stories suite,
- its tests press real keys and find every part by role and name,
- breaking a behavior on purpose makes one of them fail,
- the agent has read its screenshots in light and dark, at desktop and phone size.

## The loop

1. Read the UI SDK component in `node_modules/@ui-sdk/solid/docs/components/<name>.md`, and the `ui-sdk` skill. `node_modules/@ui-sdk/solid/dist/<name>.d.ts` lists its parts and props.
2. Read BoardUI's version of it, from the sources under BoardUI below: its parts, classes, states, and sizes. [docs/design.md](docs/design.md) maps it onto this package's tokens.
3. Build it in `src/<name>/<Name>.tsx`, with `<Name>.test.tsx` beside it, and its stories in `../ui-lab/stories/<name>/<Name>.stories.tsx`. Port BoardUI's DOM tree, classes, prop names, and sizes as written, and swap only React Aria's parts for UI SDK's. Reuse a shared look from [docs/components.md](docs/components.md#shared-looks) before copying classes, and add the component to its catalog.
4. Write BoardUI's side of the same stories and the parts to measure, then run the lab's parity suite until the story's `.parity.txt` is empty, or every line left is a departure accepted in its `parts.ts` and named in the component's top comment. [The lab's AGENTS.md](../ui-lab/AGENTS.md) says how.
5. Run `bun run test` here, then break each behavior once to see a test fail, and restore it. `bunx vitest run src/<name>` runs one folder.
6. Run the lab's stories suite, which checks contrast against WCAG AA with axe, and its visual suite, and read the screenshots of its stories. BoardUI's own pairs that miss AA are kept, as [docs/design.md](docs/design.md#colors-and-contrast) says.

Commands run from `packages/ui`, or from the root with `--cwd packages/ui`.

## Bica's own pieces

Some components have no BoardUI twin, such as `SettingsCard`, `MenuPopover`, `OptionList`, the toast stack, and `ContextMenu` ([docs/components.md](docs/components.md#bicas-own-pieces) lists them). They follow BoardUI's tokens and surfaces and have behavior tests and stories, but no parity suite. Tokens they need that BoardUI lacks go in the marked "Bica's additions" block at the end of `src/theme.css`, never as a change to a BoardUI value. Bica's own decisions that do override BoardUI, such as AA muted text and the dimmed dark mode, live in the app's `App.css`, not here.

Nothing here may import from the app. Code that runs in Node (Vite's config, the server) can't load this package's `.tsx`, so app code that Node loads mustn't import it either.

## Porting a BoardUI component

The aim is to keep as much of BoardUI's intent as possible, its markup, classes, type, props, and motion, and to take every behavior and all accessibility from UI SDK. Only the React Aria parts change. These patterns came out of porting the first 22:

- Copy BoardUI's DOM tree and classes as written, then swap each React Aria part for UI SDK's part of the same role. Keep BoardUI's prop names, sizes, and defaults, such as Button's `xs`, `small`, and `medium`, so its docs still describe ours.
- React Aria hands BoardUI its state in render props (`isSelected`, `isHovered`, `isFocusVisible`). UI SDK puts state on the element as data attributes (`data-checked`, `data-disabled`, `data-highlighted`, `data-pending`), so a class that BoardUI picks in JavaScript becomes a `data-*:` or `group-data-*/<name>:` variant. A state BoardUI reads from the whole label, like hover, comes from a named group on the label (`group/check`, then `group-hover/check:`).
- UI SDK's checkbox, radio, and switch are the control itself, a `button`, where React Aria's is a label around a hidden input. The label wraps the control, and the focus ring goes on the control.
- Type is BoardUI's composite utilities (`text-body-medium`), never a size and a weight apart. Add a missing step to `src/theme.css` from BoardUI's typography item.
- Each BoardUI color role is a token in `src/theme.css` holding its value, with a comment naming BoardUI's token. Add a token for a new role; change an existing one only after checking every component that uses it.
- BoardUI's own drawings, such as the check tick, the close x, and the select chevron, are copied as written. Its Remix icons become the Lucide icon for the same thing, from `src/icons/icons.tsx` (see Icons).
- This package has no `tailwind-merge`, so a default a caller should override goes in `[:where(&)]:`, as Popover's width does.
- A BoardUI utility that matches `:hover` or `:active` in plain CSS, like `button-press-motion`, also matches `data-force` here, so forced states show it.
- Colors are BoardUI's exactly, even where a pair misses WCAG AA: the user chose BoardUI's look ([docs/design.md](docs/design.md#colors-and-contrast)). A lint rule that blocks an exact value, such as a radius outside the set, is the user's call: keep the closest value that passes, write it in the top comment and in [docs/design.md](docs/design.md#where-bica-still-differs), and ask.
- Build the shared looks (Button, CloseButton, Input's frame) before the components that reuse them. After that, components that share no files can be ported in parallel sessions, each adding tokens to `theme.css` without rewriting it.

## UI SDK

[UI SDK](https://ui-sdk.dev) gives each component its keyboard, focus, dismissal, placement, and ARIA, and draws nothing. Its skill covers how to use and test it; these are the choices made here:

- Wrap a component UI SDK ships before building one from `@ui-sdk/core`, and keep its part names so its docs still apply.
- Its optional `web.css` stays out, since the look is BoardUI's.
- A stylesheet that hosts these components declares `@layer ui-sdk;` above `@import 'tailwindcss'`, as the lab's `playground/lab.css` and the client's `App.css` do.
- It is a beta, pinned to an exact version. Bump `@ui-sdk/core` and `@ui-sdk/solid` together, then run the tests and the shots.

## BoardUI

[BoardUI](https://www.boardui.com) is the design system to follow, exactly: its sizes, spacing, line heights, radii, type, colors, shadows, states, and motion. Its source is React on React Aria, so take the markup and classes from it and the behavior from UI SDK. A departure is allowed only where UI SDK renders a different element and styling can't close the gap, and the component's top comment names it.

- The `boardui` skill has its design rules, catalog, and patterns. Skip its install steps and `cx()`, which are for React projects.
- `https://www.boardui.com/llms.txt` indexes the docs, and `llms-full.txt` holds them all in one file.
- `curl -s https://www.boardui.com/r/<name>.json | jq -r '.files[].content'` prints a free component's source. `r/registry.json` lists the names, and the `theme` and `typography` items hold the values behind `src/theme.css`.
- `curl -s -H 'Accept: text/markdown' https://www.boardui.com/components/<name>` returns a docs page as Markdown, with usage examples.
- The `boardui-solid-port-prototype` branch has an earlier Solid port in `prototypes/boardui-solid/src/ui/`.

BoardUI's real components, served next to ours for comparison, live in the lab: `bun run reference` there fetches their sources.

The free tier is MIT, kept in `LICENSE-boardui`. Never use Pro source or copy a Pro component from its demo page; design one BoardUI only sells from the free tokens and recipes.

## Icons

Icons are [Lucide](https://lucide.dev/icons), the set the user chose for Bica, in place of BoardUI's Remix: a departure every story with an icon accepts. `src/icons/icons.tsx` draws each shape from the `lucide` package as a Solid component, 16px with a 1.75 stroke unless `class` sizes it, since `lucide-solid` is built for Solid 1: add an icon there with one import and one export, named for what it shows. Components take icons as props of the `Icon` type, so the app passes any of them. Icons are hidden from screen readers, and the control around one carries the name.

## Tests

Behavior tests run in headless Chromium through Vitest's browser mode and Playwright, since popups, placement, and focus need a real browser. `bun run checks` doesn't run them.

- Test what we wire: names, values, callbacks, defaults, and where focus lands. UI SDK already tests its own behavior.
- When `checkPattern` from `@ui-sdk/core/testing` knows the component's pattern (combobox, menu, dialog, tabs, and others), run it on our version too, since a wrapper can drop a part or a prop. Every control must have a name, which the skill's agent test checks.
- Draw with `mount` from `test/mount.tsx`, press keys with `userEvent`, and find parts with `page.getByRole`. Tests never import stories: the lab depends on the kit, never the other way.
- The first run after a test imports a UI SDK entry no test used before can fail while Vite bundles it and reloads. Run it again before debugging.
- A test's first Tab lands from outside its frame, so a tooltip doesn't count it as keyboard focus. Tab on and back first, as `src/tooltip/Tooltip.test.tsx` does.
- Run `checkPattern` last in a test: it presses keys, moves focus, and can change the value. Its dialog check wants focus back on the trigger after Tab leaves, which a non-modal popover doesn't do, so it runs on a modal one.
- Playwright's `click` waits for an `aria-disabled` button to enable, so a busy button needs `{ force: true }`. Its names ignore CSS `content` alt text, so a mark that stays out of a name, like the required asterisk, is an `aria-hidden` span.
- UI SDK repeats an announced message in an off-screen live region, so look for a toast's text inside its region.

## Rules

- `ui` never imports app code, `@bica/shared` included. The app imports from it, such as `@bica/ui/select/Select`.
- The app's `App.css` imports `theme.css` and `@source`s `src/`, then adds Bica's own tokens and overrides only Bica's decisions (AA text, the dimmed dark mode, the accent shade). Those overrides stay out of `theme.css`, which keeps BoardUI's values exactly, so the parity suite compares color for color.
- `src/` holds only the components and their tests, and `test/` the tests' helper. Stories and the comparison live in `packages/ui-lab`, one folder per component with the same name. Code that several share gets its own folder, like `src/icons/`.
- Components take `class` and add it after their own classes.
- Each component's first comment links the BoardUI page it follows, says what UI SDK gives it, and names where it departs from BoardUI.
- Only the tokens in `src/theme.css`. Bica's token lint rules apply here.
- UI SDK, the font, Vitest, and Playwright come from the root catalog, pinned as [dependencies.md](../../docs/dependencies.md) says.

## Sources

- [UI SDK](https://ui-sdk.dev) and its [repo](https://github.com/vercel-labs/ui).
- [BoardUI](https://www.boardui.com) and its [free tier](https://github.com/BoardUI/boardui).
- [Vitest browser mode](https://vitest.dev/guide/browser/).
