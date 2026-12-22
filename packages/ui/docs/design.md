# Design

How the components in `@bica/ui` look: BoardUI's design as its designers built it, under the token names of Bica's `docs/UI.md`. Read it before styling a component, along with the BoardUI source for that component.

## The rule

BoardUI's values win over `docs/UI.md` inside this package: sizes, spacing, line heights, radii, type, colors, shadows, states, and motion. A component ports BoardUI's DOM and classes as written and is measured against BoardUI's real component, by the lab's parity suite ([packages/ui-lab/AGENTS.md](../../ui-lab/AGENTS.md#parity)). Where it can't match, its top comment says why. Bica keeps three things: its token names, Inter, and Lucide's icons in place of BoardUI's Remix ones. The app's `App.css` overrides some token values after importing this theme (the root `docs/UI.md`, Tokens); the kit and the lab never see those.

## The look

BoardUI is quiet and light. White surfaces sit on white or pale grey, separated by hairline borders and soft one-pixel shadows rather than fills. Labels are Inter at medium weight, greys are Tailwind's neutral ramp, and one blue accent marks what is picked or focused. Checked controls and the primary button fill with a gradient down their face. Dark mode is BoardUI's neutral dark: a near-black canvas with grey surfaces raised on it.

## Tokens

`src/theme.css` defines them all with `light-dark()`, so `data-theme` or `color-scheme` on a parent switches them. Each holds one BoardUI value, and its comment names BoardUI's token. Where BoardUI has a role Bica lacks, the package adds a token for it, such as `control-line` for a checkbox's edge or `tint` for the soft button, rather than writing the color in a class, since the `bica/color-tokens` lint rule allows tokens only.

Type is BoardUI's ramp: each utility, such as `text-body-medium` or `text-caption-1-semibold`, sets the size, line height, tracking, and weight together. `theme.css` holds the steps in use; add another from BoardUI's typography item the same way.

## Where Bica still differs

- Radii come from the `bica/radius-tokens` set (4, 6, 8, 10, 16, 20px), so BoardUI's 12, 14, and 24px corners and the rectangle switch's small ones round to the nearest.
- UI SDK renders some parts as other elements than React Aria does: a checkbox, radio, or switch is the control itself, a button, inside its label. Each component's top comment names these.

## Colors and contrast

Colors are BoardUI's, exactly, even where a pair misses WCAG AA's 4.5:1. The user chose this: the kit follows BoardUI's look, and a lighter grey that still reads clearly matters less than matching it. These pairs miss AA today:

- White text on the primary and danger buttons, about 3.6 to 3.8:1 at the top of their gradients.
- `muted` text, neutral 500, in dark on the panel and field surfaces, and in light on the grey fills of a badge, a segmented control's track, or a panel.
- `faint` text, BoardUI's tertiary, such as a notification's timestamp.
- Kbd text on its pill, and the error hint, red 500 | 400.
- The soft button's blue text on its tint in a forced state.

The lab's stories suite runs axe on every story and lists these pairs once, by their colors, in `tests/contrast.ts`, so any other pair that misses AA still fails. Add a pair there only when it is BoardUI's own.

## States

Every component shows each state it has in a `States` story, forced on with `<Force>` (see [the lab's AGENTS.md](../../ui-lab/AGENTS.md#stories)), and its BoardUI twin shows the same. Focus is BoardUI's 2px accent ring with a 2px offset on `:focus-visible` only. Disabled is BoardUI's per component: often half opacity on the control while its label keeps its color.
