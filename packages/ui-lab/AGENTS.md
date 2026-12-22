# @bica/ui-lab

The lab where [`@bica/ui`](../ui/AGENTS.md) is judged. It holds every component's stories, BoardUI's real React components drawn as twins of them, a playground for looking at both, and three test suites that tell an agent whether its work is done. The kit never imports the lab; the lab imports the kit as `@bica/ui/...`. Read the root `AGENTS.md` and the kit's first.

## Layout

- `stories/<folder>/`: one folder per component, with the kit's folder name. Each holds:
  - `<Name>.stories.tsx`: our stories, in Solid. Each function export is a story; its slug is the file name and the export, lowercased, so `SegmentedControl.stories.tsx`'s `Sizes` is `segmentedcontrol-sizes`.
  - `<name>.reference.tsx`: BoardUI's side of the same stories, in React, with the same export names and layout classes.
  - `<name>.parts.ts`: which elements to measure on each side, and the differences kept on purpose.
  - `<slug>.parity.txt`: what still differs from BoardUI, written by the parity suite.
- `visual/<slug>/<theme>-<size>-<platform>.png`: the committed screenshots of stories without a BoardUI twin.
- `playground/`: the Solid page that shows the stories (`index.html`), one story alone (`frame.html`), `Force`, and the stylesheet.
- `reference/`: the React page that draws a BoardUI story (`reference/?theme=dark#<slug>`), its `Force`, BoardUI's stylesheet, and `fetch.ts`. BoardUI's own sources aren't committed: `bun run reference` fetches them from its registry into `reference/boardui/`, which git ignores. Run it once in each new clone or worktree, and again to pick up BoardUI's changes.
- `compare/`: the comparison. `measure.ts` runs in each page; `compare.ts`, `diff.ts`, and `commands.ts` run in Node, inside Vitest. `accept.ts` lists differences every story has.
- `tests/`: the three suites.

## Stories

- Every component has a `States` story that shows each state it has, side by side: rest, hover, pressed, focus, and where they apply disabled, checked, indeterminate, invalid, read-only, busy, open, and highlighted. A state BoardUI lacks goes in its own story, so `States` pairs with BoardUI's.
- `<Force state="hover">` from `playground/Force.tsx`, and its twin in `reference/Force.tsx`, forces a pointer or keyboard state on what it wraps: the kit's `theme.css` makes `hover:`, `active:`, and `focus-visible:` also match a `data-force` attribute on the element or an ancestor, and BoardUI's `Force` also sends the events React Aria listens for. The app never sets it. Other states come from props, such as `disabled` or `defaultChecked`. Keep one focus cell per story, since BoardUI's page can only focus one element.
- A busy story starts its action once it mounts, as `Pending` in `stories/button/Button.stories.tsx` does.
- A story file may export `known`, the stories suite's findings kept for now, as below. Other exports that aren't functions, such as sample data, are ignored.

## The suites

All three run in headless Chromium through Vitest's browser mode, each a Vitest project, so each fails for its own reason. `bun run checks` runs none of them. Commands run from `packages/ui-lab`.

| Command | Suite | Fails when |
| --- | --- | --- |
| `bun run test:stories` | `tests/stories.test.tsx` | a story throws, logs an error or a Solid warning, or breaks an axe rule (WCAG A and AA, contrast included) in either theme |
| `bun run test:visual` | `tests/visual.test.tsx` | a story without a BoardUI twin looks different, in either theme at desktop or phone size, from its file in `visual/` |
| `bun run test:parity` | `tests/parity.test.ts` | a story with a BoardUI twin differs from it in a way its `.parity.txt` doesn't already list |

`bun run test` runs all three. `-t <slug>` runs one story, such as `bun run test:parity -t select-open`.

To look at results rather than read them in the terminal:

- `bun run report` runs every suite, writes Vitest's HTML report to `.vitest/index.html`, and serves it at `http://localhost:3146`. A failed screenshot shows its Diff, Reference, and Actual images and a slider between them, and each parity test shows BoardUI's side, ours, and a pixel diff for each theme.
- `bun run test:ui` opens Vitest's live UI at `http://localhost:3146/__vitest__/`, which reruns tests and accepts a new screenshot or snapshot from the page.

Bica's sessions run with `CI=1`, where Vitest writes no new snapshot or screenshot on its own. Pass `-u` to write them, after reading what changed.

### Stories

Each finding has a short id: `dark color-contrast .text-faint` for axe (the theme, the rule, and the element), `warn STRICT_READ_UNTRACKED ../ui/src/button/Button.tsx:149:7` for a Solid warning. A story file's `known` export keeps findings for now, by story export and id pattern, each with its reason:

```ts
export const known = {
  States: {
    'light color-contrast button[data-unchecked=*':
      'Open: unselected segments miss AA in light.',
  },
};
```

`*` matches anything, and the theme may be left out. A known finding that no longer turns up fails too, so the list only shrinks. BoardUI's own color pairs that miss AA are kept apart from `known`: the user chose BoardUI's colors, so `tests/contrast.ts` lists those pairs once, by their colors, and the suite skips them in every story. A contrast finding's id ends with its pair, such as `(#737373 on #262626)`. See the kit's [design.md](../ui/docs/design.md#colors-and-contrast).

### Visual

Parity already checks every story with a BoardUI twin against BoardUI, live, on every run. The visual suite covers the rest, the stories of states BoardUI lacks, such as a busy button or a bottom sheet, so their screenshots are the only ones committed, under `visual/`, at double density, named for the platform they were taken on. A failure prints the paths of the new picture and a diff in `.vitest/visual/`: read both, and if the change is meant, run `bun run test:visual -u -t <slug>` and read the new files. When a story gains a twin, delete its folder in `visual/`. Screenshots set the viewport but not a coarse pointer, so `touch:` sizes don't show in them. Check contrast in both themes, clipping at the phone size, and where popups landed.

To read any story's screenshots, twin or not, open it in the playground, or look at the comparison images the parity suite writes to `screenshots/parity/`.

### Parity

For each story with a twin, the parity suite opens BoardUI's page and ours in their own browser context, at the same viewport and density, in both themes, and freezes every animation at the same frame. Then it compares three things:

- The parts named in `<name>.parts.ts`, item by item: box, padding, gap, border, radius, colors, gradients, shadow, outline, opacity, each part's offset from its item, and the type of the parts listed in `typed`. Numbers catch a 1px misalignment a screenshot hides.
- Everything else that paints, so nothing goes unmeasured that `parts.ts` leaves out: filled or bordered boxes, runs of text, and icons, paired by where they sit on screen rather than by the DOM, which differs. Something only one side draws is reported too.
- The accessibility tree, from Playwright's ARIA snapshot, line by line. React Aria and UI SDK name and nest some parts differently, and this shows where.

Each difference has an id, such as `dark-desktop [2] box.radius`, `light-desktop paint text "Rest".color`, or `light-desktop aria + combobox "How often"`. What's left after `accept` goes to `<slug>.parity.txt`, with the share of pixels that differ in a header line. A new difference fails the suite, and so does a fixed one, until `-u` writes the shorter file. The goal is a file with only its header.

A difference kept on purpose goes in `accept` in `parts.ts`, with its reason, and the component's top comment names it:

```ts
export default {
  switch: {
    item: { ref: 'label', ours: 'label' },
    accept: {
      'thumb.radius': 'The radius lint rule allows 2px, not 1px (design.md).',
      'aria + switch *': "UI SDK's switch is a button with role switch.",
    },
  },
};
```

A pattern matches an id, or the whole line with its values, each with or without its theme and size, and with or without its item number. Matching the values, as in `*.radius: ref 24px  ours 20px`, keeps any other change to the same property visible. An `accept` entry that matches nothing fails the suite. `compare/accept.ts` holds the ones that hold for every story: what React Aria does that UI SDK doesn't, such as its hidden Dismiss button, and the token-level departures in the kit's [design.md](../ui/docs/design.md#where-bica-still-differs), such as radii rounded to the lint rule's set, matched by their exact values.

`bun run compare <slug>` looks at one story closely. It runs the same comparison, prints every difference, accepted or not, and checks nothing. `--theme light|dark|both` (both by default), `--phone` for the phone size, `--hover part:i` and `--press part:i` to put the pointer on an item's part first, `--tab N` to press Tab first, and `--all` to print the values that match too. Each run saves BoardUI's side, ours, and a pixel diff as one picture in `screenshots/parity/<slug>/`.

## Playground

`bun run dev` serves the playground at `http://localhost:3145`: the stories, each drawn in light and dark side by side, at desktop or phone width. The list on the left folds each component's stories under its name. A frame per theme keeps each story's popups, which open on `<body>`, in its theme, and gives the phone a real 390px viewport. The BoardUI button shows BoardUI's twin under ours.

## Rules

- The lab imports the kit as `@bica/ui/...`, never by a relative path into `../ui`.
- BoardUI's twin stories, its reference page, and `parts.ts` files are React or Node, and type-check apart in `reference/tsconfig.json`. Bica's token lint rules don't apply to them, since they copy BoardUI's own classes.
- Code under `compare/` other than `measure.ts` runs in Node inside Vitest, so it uses Node's APIs, not Bun's. Imports that the Vitest config reaches carry their `.ts` extension, for Vite's config loader.
- Never use BoardUI's Pro source. The free tier is MIT, kept in `LICENSE-boardui`.

## Sources

- [Vitest browser mode](https://vitest.dev/guide/browser/), its [visual regression testing](https://vitest.dev/guide/browser/visual-regression-testing) guide, and [commands](https://vitest.dev/api/browser/commands).
- [Playwright's ARIA snapshots](https://playwright.dev/docs/aria-snapshots).
- [axe-core](https://github.com/dequelabs/axe-core).
