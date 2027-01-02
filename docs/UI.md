# UI

How Bica looks, and the rules that keep it that way. Read it before touching UI.

## The feel

- Calm, dense, and fast. Content comes first and the frame around it recedes. Decoration must carry meaning.
- The phone is first-class. Every feature works there, and it isn't a reduced desktop.
- Interactions respond on the same frame. Animations are short and never block.
- The components are [BoardUI](https://www.boardui.com)'s: neutral greys, one blue accent, Inter. The layout and the restraint are [Linear](https://linear.app/now/behind-the-latest-design-refresh)'s.

Bica is a professional tool with a little warmth, never a cartoon. The warmth is coffee, and it shows in two places. While you wait, the working line has a steaming cup and phrases like "Pulling a shot". On the home page, the greeting changes each time, and may joke. Everything else uses plain icons and plain words. A failure says "Failed", and a button says "Commit". What a model does is named in words, never marked with a sparkle. There is no mascot, no filled illustration, and no confetti.

## Components

Shared components live in the library, `packages/ui`, imported as `@bica/ui/<folder>/<Name>`. Look through [its catalog](../packages/ui/docs/components.md) before styling a raw `<button>` or `<input>`. If two places style the same control by hand, it belongs there. Components of one feature live in that feature's folder, and `packages/client/src/ui/` keeps only shared pieces that hold app state.

### Which one to use

- `primary` is the one main action of a view, and a view has at most one. Where there is a composer, it's the send button. `secondary` is the usual action, `soft` a main action that stays on screen, like commit, `ghost` is for toolbars, and `danger` ends something live, like a call.
- A modal is a `Dialog`, and a menu from a button is a `MenuPopover`. Both turn into bottom sheets on the phone. A `Popover` explains or edits in place.
- Ask before a destructive action with `confirmAction`, never `window.confirm()`: the native apps' web view answers that with false at once.
- `Tabs` switch what a column shows. A `SegmentedControl` picks a mode in place.
- A page that isn't a session is a `PageHeader` over a `PageBody`, with `List` trays, or `SettingsCard`s in Settings. An empty list is an `Empty` that says how to get a first item.
- An error that blocks a form is an `Alert` in place. One with nowhere to show is a `toast.error`. Turn known errors into a sentence that says what to do.
- Everything in a context menu must be reachable another way. A long press is hard to discover, so on touch the busiest rows also show a "⋯" button. Swipe actions aren't used for the same reason.

Override a component through `class`, but don't fight its base with a second height or padding. Add a variant instead. Icons are [Lucide](https://lucide.dev/icons), from `@bica/ui/icons/icons`: add a missing one there, never as a hand-drawn SVG.

### Waiting

Each kind of wait has one look:

- Data on its way shows nothing, just the page frame with blank areas. A skeleton that flashes for a moment reads slower than nothing.
- An action in flight is a `loading` button. `disabled` means "you can't".
- Work in progress has a label that shimmers, or the `Spinner`, the only spinner. The agent's turn has the coffee cup.
- A long wait shows a live timer, not a bigger spinner.

## Tokens

Colors, radii, shadows, and type sizes are tokens, named for their role. Tailwind's own don't exist here, and lint fails on them and on raw values. BoardUI's tokens are in `packages/ui/src/theme.css`, and Bica's additions and overrides in `packages/client/src/App.css`, with a comment on what each is for. Each token holds its light and dark value, so a component never asks which theme is on.

### Color

Surfaces step toward you. Stack at most two steps:

- `ground` is the window, where the sidebar and side panel sit flat.
- `bg` is the page, the one raised surface where you read.
- `panel` is a toolbar, or the grey tray that holds a white card. Menus, lists, code, and the composer all use this tray.
- `surface` is what you act on or what floats: cards, the composer's box, dialogs.
- `well` is what sits sunk, such as inline code.

Text is `fg`, or `muted` for anything secondary. `faint` is only for decorative icons.

Color is for what needs you. `accent` is blue and wants you, `running` is green, `warn` amber, `danger` red, and `merged` purple. An icon or meter that only labels stays grey. Diff counts and lines are blue and orange (`added`, `removed`), since many colorblind people can't tell green from red. A bot's color fills only its mark, never text, status, or rows.

Text meets WCAG AA in both themes. Amber can't, so warning text uses `warn-ink`, and small text on a tint of its own color uses that color's `-ink` shade. Dark mode is a dimmed grey, not black, so shadows and raised surfaces still show.

### Shape and size

- Controls take `rounded-sm`, `-md`, or `-lg` by height, and surfaces `rounded-card`, `-sheet`, or `-tray`. Nested corners are concentric: the inner radius is the outer one minus the padding.
- Controls and rows are 24, 28, or 32px high. On touch, anything tappable grows to 44px.
- Shadows go on what floats and on controls that stand up from their surface.

### Type

Pick a size by what the text is, not by how big it should look:

- `text-meta` (12px) for times, counts, and hints. Nothing is smaller.
- `text-ui` (14px) for everything you click or scan.
- `text-code` (13px) for code, tool output, diffs, and terminals.
- `text-read` (16px) for the conversation, and for inputs on touch, since iOS zooms into smaller ones.
- `text-title` (20px) for a page's title, and `text-display` (24px) for one big number or greeting.

## Motion

- Only entrances animate. Closing is instant.
- Don't animate what you do a hundred times a day or from the keyboard, such as switching sessions.
- A change plays only when you saw it happen, never on load.
- Hover and press take about 150ms, panels and sheets at most 200ms.
- Under reduced motion, fades and progress signals stay and movement stops. Settings can override the system here, so use `motion-safe:` and `reducedMotion()`, never `prefers-reduced-motion`.

The ready-made animations are utilities in `packages/ui/src/theme.css`, such as `pop` for menus, `sheet` for phone sheets, `appear` for things that turn up on their own, and `expand` for a `<details>`. Text the fast model writes in place, like a title, fades in with `arrive` so the swap isn't missed. For motion work, read Emil Kowalski's [design-engineering skills](https://github.com/emilkowalski/skills), which set the bar.

A short sound plays when a session stops running. Settings turns sounds off per device.

## Layout

[layout.md](./layout.md) says what the sidebar, the page, and the side panel hold on each screen size. These rules keep them calm:

- From `md` up, the page is a white card in front of the sidebar and side panel. On the phone it fills the screen.
- The sidebar and side panel stay quiet: a grey fill for the current row, not the accent, and flat lists under plain headings.
- Prompts are white cards, replies are bare prose, and tool calls are plain rows, so the replies stay the loudest thing in a transcript.
- The composer is a grey tray with a white box, floating over the transcript. Notes to you, such as queued prompts, are one-line `Strip`s on the tray.
- A session's status is always the same ring, and each state differs in shape as well as color.
- On the phone, expanded output has no height cap and wraps long lines, so the transcript is the only thing that scrolls.

### On touch

- Hover styles only apply where there is a pointer, and the `touch:` variant sizes for fingers.
- Enter adds a new line and the button sends. On desktop, Enter sends.
- Respect the safe areas, and use `100dvh`, so the composer sits on the keyboard.
- Set `overscroll-behavior: contain` on scroll areas.

## Accessibility

Use semantic HTML first, and ARIA only to fill gaps. Everything works from the keyboard with a visible focus ring. Dialogs trap focus, close on Escape, and hand focus back. Status is never color alone.

## Checking the UI

Look at every change in a real browser with [`agent-browser`](https://github.com/vercel-labs/agent-browser), in light and dark, and at phone size (`set viewport 390 844`). Check `errors` and `console` for Solid warnings too. For a change to a shared component, check the pages that use it.

To review a whole screen, use the [`unslop-ui`](https://github.com/una/unslop-ui) skill. Where it disagrees with this page, such as on Inter and Lucide, the home greeting, confirmations, or loading placeholders, this page wins.

### Test data

In development, open any page with `?data=demo` or `?data=worst` to swap real data for test data. Worst holds long names, missing fields, huge counts, and non-Latin text, so check screens against it. `empty`, `one`, and `huge` cover the other extremes. A switch in the corner changes or ends it, and it lasts for the tab.

Nothing you do on test data reaches the server: commands are only logged to the console. Reads it doesn't cover still go through. The data is in `packages/client/src/fixtures/`.

### Debugging Solid updates

When something doesn't update, updates too often, or is slow, record what happened instead of guessing. The dev server has a recorder at `/__solid/diagnostics`, which needs an open page:

- `POST` `{"method":"begin"}`, then `{"method":"end"}`, to record everything in between.
- `{"method":"whyDidRun","params":{"name":"<scope name>"}}` lists each re-run of one scope, and `{"method":"costs"}` shows where the time went.

Reports use the names you give signals, memos, and effects with `{ name: '…' }`, so name them. `packages/client/node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md` explains how to read the results and set limits in tests.

## Where to look for ideas

- [affectUI](https://www.affectui.com) has components for AI products, the closest match to what Bica shows. Its question cards and loading buttons shaped Bica's. Its docs are at `https://www.affectui.com/llms-full.txt`.
- [Arc](https://uiarc.dev) is a wider kit in the same spirit.
- Linear's posts on [its redesign](https://linear.app/now/how-we-redesigned-the-linear-ui) say what it chose and why.
- ChatGPT, Claude, Codex, and Cursor for chat, Zed, Conductor, and GitHub for diffs, and Raycast for motion. [inspiration/](./inspiration/README.md) has screenshots of agent UIs, and [Mobbin](https://mobbin.com) of many other apps.

These kits are React, so port the idea, never the code. Bica's tokens and motion rules win.
