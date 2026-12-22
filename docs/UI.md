# UI

How Bica looks and is built. Read before touching UI.

## Principles

- Calm, dense, fast. Content comes first and chrome recedes. Decoration must carry meaning.
- Mobile is first-class. Every feature works on a phone, and it's not a reduced desktop.
- Instant. Interactions respond on the same frame. Animations are short (≤200ms) and never block.
- One look: BoardUI's components (neutral greys, a blue accent, Inter) with Linear's restraint around them. See References.

### Personality

Bica is a professional tool with a little warmth, never a cartoon. The warmth comes from coffee, and shows only while you wait.

- No mascot, faces, filled illustrations, confetti, or bright color fills.
- Actions, navigation, and labels use plain Lucide icons and plain words: a failure says "Failed", a button says "Commit".
- Coffee lives in status: the working line (a cup with rising steam or filling, phrases like "Pulling a shot") and the sounds.
- Open question: whether a few more states get their own line-drawn cup, such as a cup that tips over on failure. If so, a moment plays only when you saw the change, one per change.

## Stack

- Tailwind v4 is configured in CSS, with no config file. `packages/client/src/App.css` imports the kit's `packages/ui/src/theme.css` (BoardUI's tokens), scans `packages/ui/src` with `@source`, and adds Bica's tokens in its `@theme`. Reusable class groups are `@utility`.
- Building blocks with no app knowledge live in the component library, `packages/ui`, imported as `@bica/ui/<folder>/<Name>`. Read its [AGENTS.md](../packages/ui/AGENTS.md) before adding one. Platform features come first inside it: `<dialog>`, `popover`, CSS anchor positioning, `<details>`, `field-sizing: content`, view transitions.
- Other components live in their feature's folder, such as `packages/client/src/sessions/`. `packages/client/src/ui/` keeps only what holds app state, such as per-device settings and the error reader.
- Pierre's views (`@pierre/diffs`, `@pierre/trees`) are themed through their CSS variables. Files and diffs take their options from `packages/client/src/files/pierre.ts`, so every diff looks the same, Markdown's code blocks included.

## Building blocks

Reach for these before styling a raw `<button>` or `<input>`. If two places style the same control by hand, it belongs in the library.

| Job | Parts |
| --- | --- |
| Actions | `Button` (variants `primary`, `secondary`, `soft`, `ghost`, `danger`; sizes `xs`, `compact`, `small`, `medium`; `loading`; `round`; icon-only is `square` with a `title`), `buttonClass()` for links and triggers, `CopyButton`, `Kbd` (hidden on touch) |
| Fields | `Input` and `fieldFrame`, `Textarea` (`autoResize`), `TextField` (a labelled field that shows a check or the reason it's wrong), `InlineInput` (rename in place), `Select`, `Switch`, `CheckMark`, `SegmentedControl`, `Tabs` with `TabsList`, `TabsTab`, `TabsPanel` |
| Lists and menus | `MenuPopover`, `MenuPopoverSearch`, `OptionList`, `optionClass`, `OptionGroup`, `NoMatches`, `ContextMenu` with `MenuButton`, `Summary` and `summaryClass` (a `<details>` row), `Chevron` |
| Surfaces | `Dialog` with `DialogContent`, `DialogHeader`, `DialogBody`, `DialogFooter`; `confirmAction`; `Drawer`; `Popover`; `SettingsCard` with `SettingsRow`, `SettingsToggle`, `addRowClass`, `addTileClass`, `valueClass`; `List` and `rowClass`; `CodeBlock`; `Strip` (one line on a tray: icon, label, action); `Empty`; `Failed` |
| Pages | `PageHeader` (title, one muted line on what the page is for, actions), `PageBody` |
| Status | `Counter` and `counterClass()`, `Spinner`, `ThinkingLoader`, `Badge` and `badgeClass`, `Alert`, `toast` (`.success`, `.error`, `.info`, `.loading`, `.promise`, `.dismiss`) |
| Numbers | `RollingNumber`, `Progress` (`tone` `plain`, `warn`, `danger`), `Breakdown` (a total split into ranked parts) |
| Keyboard | `createActiveOption` (a list driven from a search field, as a combobox), `moveFocus` (arrow keys in menus and tabs) |
| Motion | `createHighlight` (gliding hover fill), `createFlip` (rows glide to a new place), `createDropZone` (files dragged over), `arrive` (text the fast model wrote fades in) |
| Helpers | `createStopwatch` and `formatLive` (live timers for long waits), `formatDuration`, `formatTokens`, `formatCost`, `stored(key, default)` (a per-device setting in `localStorage`), `matches(query, ...texts)` (search filtering), `isTouch()` |

### Using them

- `primary` is the one main action of a view, and a view has at most one. Wherever there is a composer, it's the send button.
- `secondary` is the usual action on a page, card, strip, or row. `soft` is a main action that stays on screen, like commit, or one next to a `primary`.
- `ghost` is for toolbars and actions that only show on hover. `danger` ends something live, like a call.
- Overrides go through `class` and must not fight the base (no second `h-*`, `px-*`, `gap-*`). Add a variant or size instead. Longhands like `rounded-r-none` or `pl-*` are fine.
- `cursor: pointer` comes from a base rule in `App.css`. Don't add `cursor-pointer` by hand.
- Icons are [Lucide](https://lucide.dev/icons), 16px, stroke 1.75, from `@bica/ui/icons/icons`. Never hand-draw an SVG icon: import the shape from `lucide` and add one line there. `lucide-solid` targets Solid 1, so a small wrapper draws the shapes.

### Shells

- A modal is a `Dialog`, a bottom sheet on phones. The command palette is the one exception: it fills the phone screen.
- Ask before a destructive action with `await confirmAction(...)`, never `window.confirm()`. The native apps' web view answers that with false at once.
- A menu from a button is a `MenuPopover`, a sheet on the phone. A popover that explains or edits in place is a `Popover`. Rows go in an `OptionList`.
- On the phone, the sidebar and side panel open in a `Drawer`.
- Row heights: menu and picker rows 32px, sidebar links 36px and tree rows 32px, transcript rows 28px. Pickers driven from a search field (project menu, ⌘K) fill the keyboard's row (`data-active`) instead of gliding.
- The composer is a grey tray (`trayClass`) floating over the transcript, holding the white box. Notes above the box (parent in charge, watched by, queued prompts) are `Strip`s on the tray. Branch, folder, and the context chip sit under it. The call bar takes the box's place.
- In the transcript, your prompts are white cards, replies are bare prose, and tool calls and thoughts are plain rows. A call's command, arguments, and output are each a `CodeBlock`. A failed turn is a row with a red circle icon.
- A request card is a grey tray holding a white sheet. A question's options are radio or checkbox cards.
- A page that isn't a session (Schedules, Artifacts, Dreams, Settings) is a `PageHeader` over a `PageBody`, under a `TopBar bare`. Its lists are `List` trays, one per group; Settings uses `SettingsCard`. A page under another one (an artifact, a proposal) links the parent's name before its title.
- An empty list is an `Empty` with an icon, a title ("No schedules yet"), how to get a first one, and at most one secondary action. A missing item is an `Empty` titled "… not found", with why and a way back.
- A session's status is one ring family (`StatusDot`). Each state differs in shape as well as color: idle an empty ring, running a spinning arc, waiting a ring with a dot and a breathing halo, done a filled ring, failed a ring with an x.
- `Tabs` switch what a column shows, in the `gray` variant, since the accent is kept for what needs you. A `SegmentedControl` picks a mode in place (the theme, a file's view).
- Errors that block a form are an `Alert` in place. Failures with nowhere to show go to `toast.error`. Give `Alert` plain text: it folds away a raw response such as `403 {"error":…}`. Servers should still turn known errors into a sentence that says what to do, as `connectors/composio.ts` does.

### Loading and busy

One look per kind of wait.

- Working: the `Spinner`, the only spinner. `ThinkingLoader` adds a rolling label. The agent's turn shows the coffee cup instead.
- A label for work in progress shimmers (`shimmer`): Working, Compacting context.
- An action in flight is a `loading` button, not `disabled`, which means "you can't".
- Data on its way shows nothing: the page frame with blank areas. A skeleton that flashes for a moment reads slower than nothing.
- A long wait shows a live timer (`formatLive`), not a bigger spinner.

## Tokens

Tokens are defined once with `light-dark()`. Light and dark follow the system unless Settings → General → Appearance forces one per device, which sets `data-theme` on `<html>` before first paint. Anything themed follows `color-scheme`, never `prefers-color-scheme` directly.

Color, radius, shadow, and type tokens are the only ones that exist. Tailwind's own are removed, and lint rules in `lint/bica.js` fail on Tailwind names, raw values, and names `@theme` doesn't define. A new token goes in `@theme` and here.

### Color

- Layers: `ground`, `frame`, `bg`, `panel`, `surface`, `well` (see Layers). `backdrop` dims the page behind a dialog. `paper` is plain white for a page with its own colors, like an HTML preview.
- Fills and lines: `hover`, `active` (a picked row, a pressed button, a field), `line`, `line-strong`. They are washes, so they show on every layer.
- Text: `fg`, `muted` for anything secondary, and `faint` only for decorative icons.
- Meaning: `accent` (blue, what wants you), `running` (green), `warn` (amber), `danger` (red), `merged` (purple), and `added` and `removed` (blue and orange, a colorblind-safe pair) for diff counts and lines.
- `muted` and every meaning color except `warn` pass AA as text in both themes. Warn text uses `warn-ink`. Small text on a tint of its own color uses the `-ink` shade (`accent-ink`, `running-ink`, `warn-ink`, `danger-ink`, `merged-ink`).
- `on-fill` is text on a filled button. `bg-button-primary` draws the primary gradient. `thumb` is a segmented control's thumb.
- Color is for what needs you. An icon or meter that only labels stays `fg` or `muted`, and turns `warn` or `danger` when it needs you.
- Bot colors (`bot-blue`, `bot-teal`, `bot-green`, `bot-olive`, `bot-amber`, `bot-rose`, `bot-plum`, `bot-slate`, one per name in `packages/shared/src/bots.ts`) fill only the bot's mark, a tile with a white letter. Never text, status, or rows.
- Dark mode is dimmed, after [GitHub's Dark Dimmed](https://github.blog/changelog/2021-04-21-dark-dimmed-theme-is-now-available-on-github/): a grey page, not black, so shadows and raised surfaces still show. Pierre's diffs share the background.
- Copper is the brand outside the app (logo, Mac launcher, the `bica` artifact theme), never a token in it.
- Replies wrap with `text-wrap: pretty`, headings with `balance`.

### Layers

From the ground, each surface steps toward you. Stack at most two steps.

- `ground`: the window. The sidebar and side panel sit flat on it.
- `bg` with a `frame` edge: the page, the one raised surface where you read.
- `panel`: toolbars, and the grey tray that holds a white card (menus, settings groups, lists, code, the composer, questions).
- `surface`: what you act on or what floats: cards, the composer box, menus, dialogs.
- `well`: what sits sunk, such as inline code and table heads. It is a wash, so it reads one step in on any layer.

### Radius

- Controls by height: `rounded-sm` (4px) for swatches, inline code, badges; `rounded-md` (6px) for rows and controls up to 28px; `rounded-lg` (8px) for 32px+ controls, chips, strips.
- Surfaces: `rounded-card` (10px) for cards, menus, popovers, dialogs, code blocks; `rounded-sheet` (16px) for your prompts, the composer box, a code tray, and bottom-sheet tops; `rounded-tray` (20px) for drawers and a tray holding a sheet-round card.
- `rounded-cell` (2px) for meter cells and bar segments. `rounded-full` for round buttons, dots, and bars.
- Nested corners are concentric: inner radius = outer radius − padding. A `rounded-card` with `p-1` holds `rounded-md` rows.

### Shadows

Shadows go on what floats, on controls that stand up from their surface, and as a one-pixel contact line under a white card. Headers have no line under them. In dark mode shadows get darker.

- `shadow-raised`: resting on the page.
- `shadow-control`: `primary` and `secondary` buttons, thumbs of segmented controls and switches.
- `shadow-float`: the composer and the call bar.
- `shadow-menu`: menus, popovers, toasts.
- `shadow-sheet`: dialogs, bottom sheets, drawers.

### Heights

Controls and rows step 24 · 28 · 32px (`Button` sizes `xs` · `compact` · `small`, with `medium` at 36px). Bars (top bar, panel and dialog headers) are 48px. On touch, anything tappable grows to 44px (`touch:h-11`). Padding is `px-1.5` in 24–28px rows and `px-2.5` in 32px+ controls.

### Type

Sizes are defined by role, each with its line height. Pick by what the text is, not how big it should look.

- `text-meta` (12px): times, counts, hints. Nothing is smaller.
- `text-ui` (14px): everything you click or scan. The body default.
- `text-code` (13px): code, tool output, diffs, terminals.
- `text-read` (16px): the conversation and touch inputs, since iOS zooms below 16px.
- `text-title` (20px): a page's title.
- `text-display` (24px): one big number or greeting per screen.
- `font-ui` (Inter) for everything, replies included. `font-mono` (Atkinson Hyperlegible Mono, self-hosted so the terminal can measure its cells) for code, paths, diffs, and terminals.
- Weight: `font-medium` for labels and titles, `font-semibold` for emphasis in a row, `font-bold` for headings in a reply.

## Motion

Hover and press take about 150ms, panels and sheets at most 200ms. `ease-out` is a strong curve, drawers and sheets use `ease-drawer`, and `ease-spring` overshoots a little for things springing back.

- Entrances only: closing is instant.
- Fades stay under reduced motion; movement is `motion-safe`.
- Don't animate what you do 100+ times a day or from the keyboard: switching sessions, shortcuts, list navigation.
- A change plays only when you saw it happen, never on load or when switching sessions.

### Patterns

- Buttons sink to 97% while pressed, except while `loading`.
- The hover fill of menus glides to the row under the pointer (`createHighlight`); keyboard moves land at once.
- Sidebar rows glide to a new place when the order changes (`createFlip`), but not when switching sessions.
- Toasts slide in from the top, stack, fan out on hover or tap, and swipe away.
- Text the fast model writes in place, like a title or commit message, fades in with an accent tint (`arrive`), so the swap isn't missed. The idea comes from [How I make apps feel premium](https://youtu.be/MXLF8b15GhQ).
- A prompt the agent takes slides from its queue line into the transcript.

### Utilities

In `App.css` unless noted:

- `pop`: menus, popovers, dialogs fade and grow in from their origin.
- `sheet`: phone bottom sheets slide up (`max-md:sheet md:pop`).
- `appear`: things that turn up on their own (a question, a warning) fade and settle.
- `expand`: a `<details>` opens smoothly.
- `fold`: a part unfolding in place. Set `data-open`, and `inert` while closed.
- `swap-in`: an icon replacing another in place.
- `roll-in` / `roll-out`: a label rolling in where another was (`--roll-from` negative to roll down).
- `morph`: a box whose width JS sets glides to the new size.
- `glide`: the segmented thumb sliding between options.
- `shine` (the kit's theme): busy content dims under a sweeping band of light. It stays under reduced motion.
- `draw`: an SVG stroke drawing itself (give the path `pathLength="1"`).
- `stream-in`: a block of a streaming reply fading in.
- `cell`: a meter cell. `--i` is its index, and `data-busy` makes it breathe while work runs.
- `animate-breathe`: the halo around a dot that waits on you, `motion-safe` only.
- `animate-ray`, `animate-steam`, `animate-fill`: the spinner's rays and the working cup.
- `animate-nudge`: a small shake for the context chip of a session that grew too big.
- `context-target`: a row held on touch sinks until its context menu opens.

## Sound

Short sounds synthesized with Web Audio: a chime when a session stops running, a cheer for a compaction. One plays per change across open tabs. Settings → General → Appearance turns them off per device.

## Layout

What each screen size shows is in [layout.md](./layout.md): phone below `md`, tablet `md` to `xl`, wide from `xl`. State lives in `packages/client/src/ui/layout.ts`.

- From `md`, the page is the one raised surface, after Linear: a white card with a hairline edge and an 8px inset, in front of the sidebar and side panel, which sit flat on the darker ground. On the phone the page fills the screen.
- The sidebar stays quiet: the current row gets a grey fill, not the accent. Counts and ages are `Counter`s. It ends in an account card with the server, plan account, and usage ring.
- The side panel sits flat on the ground, with no trays: the Changes tab's one white card is the commit box, and its sections (Staged, Changes, Commits) are quiet headings over flat lists, like the sidebar's. The Files tab is one flat tree.
- The gap between the page and a column belongs to the column, so each resize line sits on the page card's edge.
- Toggles sit in the page's top bar.
- Hiding or showing a column slides it. Dragging an edge or resizing the window stays instant.
- Columns resize by dragging their inner edge (arrow keys when focused, double-click resets). The centre column always keeps 400px.
- Overlays have a backdrop and make `main` inert. Navigating closes them.
- Visible scrollbars are a thin thumb with no track.
- The transcript and composer share one centred column (`chat-column`, max 720px).
- On the phone, expanded tool output, thoughts, and diffs have no height cap and wrap long lines, so the transcript is the only scroller. Diffs are unified on the phone.

### Context menus

Right click, the menu key, Shift+F10, or a long press opens a menu on the thing under the pointer. One `ContextMenu` is mounted in `App.tsx`. An element opts in by spreading `contextMenu(() => items)` and adding the `context-target` class.

- Items are read when the menu opens, so they see current state. An item is `{ label, icon, onSelect, danger?, disabled?, hint?, keys? }`, and `'separator'` splits groups. A string `disabled` is the reason, shown on hover.
- A long press is hard to discover, so on touch the busiest rows (sessions) also show a "⋯" `MenuButton`. Swipe actions aren't used for the same reason.
- Keep menus short, with the most common action first. Everything in a menu must be reachable another way.
- File rows are Pierre trees, which draw their own "⋯" and open the same menu.

### Mobile checklist

- `viewport-fit=cover` and `env(safe-area-inset-*)` padding.
- `interactive-widget=resizes-content` and `100dvh`, so the composer sits on the keyboard.
- Inputs at least 16px so iOS doesn't zoom.
- Touch targets at least 44px; hover styles only under `@media (hover: hover)`.
- `overscroll-behavior: contain` on scroll areas.
- On touch, Enter inserts a newline and the button sends. On desktop, Enter sends.
- `touch:` variant (`pointer: coarse`) for touch-only sizing.
- `theme-color` meta matching `bg`.

## Accessibility

- Semantic HTML first (`nav`, `main`, `aside`, `button`, `a`); ARIA only to fill gaps.
- Visible `:focus-visible` everywhere and full keyboard operation.
- Tabs follow the ARIA tabs pattern. A search field that drives a list is a combobox.
- Dialogs and sheets trap focus, close on Escape, and hand focus back.
- Settings → General → Appearance → Motion can override the system's reduced motion per device. So gate CSS with `motion-safe:` / `motion-reduce:` and JS with `reducedMotion()`, never `prefers-reduced-motion` directly. Progress signals (spinner, `shimmer`) stay on, since they carry state.
- Text contrast is WCAG AA in both themes. Status is never color alone: pair it with a label or shape.

## Checking the UI

### Test data

Check screens against the worst realistic data too: long names, missing fields, huge counts, non-Latin text. In development, open any page with `?data=worst` (or `demo`, `empty`, `one`, `huge`, or `live` for real data), or pick one under Settings → Test data. A switch in the bottom right changes it, – hides it until a reload, and × turns it off. It stays on for the tab.

- Test data stands in where topics are read (`useTopic`), so every screen gets it. It never reaches the server or the device's cache.
- It covers the whole app, in `packages/client/src/fixtures/`. In `demo` and `worst`, models, providers, plan usage, and context have test data too, and Compact and Prune play out on them.
- In `demo` and `worst`, a few sessions play out live: one runs on a loop, one waits on a question, one holds every kind of finished row.
- `/s/demo-shortcuts?data=demo` doubles as a screenshot: one session from prompt to reply, with its changes.
- Commands are logged to the console and never sent. Reads the test data covers answer from it; others go to the server.

### Debugging Solid updates

When something doesn't update, updates too often, or is slow, record what happened instead of guessing. The reports name signals, memos, and effects by their `{ name }` option.

- On the dev server, `diagnostics: true` in `packages/client/vite.config.ts` turns on `/__solid/diagnostics`. It needs an open page, for example through `agent-browser`.
- `GET` it for the status and connected pages.
- `POST` `{"method":"begin"}`, then `{"method":"end"}`, to record everything in between.
- `{"method":"whyDidRun","params":{"name":"<scope name>"}}` lists each re-run of one named scope. `{"method":"costs"}` returns the cost tables.

## References

### Skills

Emil Kowalski's [design-engineering skills](https://github.com/emilkowalski/skills) set the bar for motion. Read them before motion work: [emil-design-eng](https://github.com/emilkowalski/skills/blob/main/skills/emil-design-eng/SKILL.md), [find-animation-opportunities](https://github.com/emilkowalski/skills/blob/main/skills/find-animation-opportunities/SKILL.md), [improve-animations](https://github.com/emilkowalski/skills/blob/main/skills/improve-animations/SKILL.md), and [review-animations](https://github.com/emilkowalski/skills/blob/main/skills/review-animations/SKILL.md). The repo's `frontend-design` skill covers visual direction and typography.

### Apps

[Mobbin](https://mobbin.com) has real app screens, searchable through its [MCP server](https://docs.mobbin.com/mcp/features). [Refero](https://refero.design) covers web and SaaS. Screenshots of other agent UIs are in [inspiration/](./inspiration/README.md).

| Area | Look at | Take |
| --- | --- | --- |
| Chat | ChatGPT, Claude, Codex, Cursor | Prose replies without bubbles, the composer as the hero |
| Layout and density | Linear | The page in front, quiet active states, few soft borders, keyboard-first |
| Panels and diffs | Zed, Conductor, GitHub | Collapsible panes, compact file tree, readable mobile diffs |
| Polish | Raycast, v0 | Motion restraint, typography, empty states |

### Component kits

React kits close to Bica's look. Look here first when designing a new agent surface.

- [BoardUI](https://www.boardui.com): the components' look. `packages/ui` ports it onto UI SDK.
- [affectUI](https://www.affectui.com): components for AI products, the closest match to what Bica shows. `RollingNumber`, loading buttons, the toast stack, `ThinkingLoader`, question cards, the context field, and ⌘K come from it. Docs are at `https://www.affectui.com/llms-full.txt`, free sources at `https://www.affectui.com/r/<name>.json`.
- [Arc](https://uiarc.dev): a wider kit in the same spirit, docs linked from `https://uiarc.dev/llms.txt`.

How to read them:

- Each item's Motion, Accessibility, and "When not to use" notes are worth more than its props.
- Read free items' keyframes, easing, and durations. Pro items have no source, but their demo pages run the real thing: inspect them with `agent-browser` and `document.getAnimations()`.
- Port the idea, never the code: they are React. Bica's tokens and motion rules win.
- Not taken: big illustrations, and pills where a word does.

### Linear

BoardUI gives the components; Linear gives the layout and restraint. Its redesign posts say what it chose and why:

- [A calmer interface for a product in motion](https://linear.app/now/behind-the-latest-design-refresh): navigation recedes, fewer and softer borders.
- [How we redesigned the Linear UI](https://linear.app/now/how-we-redesigned-the-linear-ui): the inverted L of sidebar and header, layers from opacities of black and white.
- [A design reset](https://linear.app/now/a-design-reset): why a growing product redoes its surfaces now and then.
