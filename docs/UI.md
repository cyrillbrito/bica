# UI

How Bica looks and is built. Read before touching UI.

## Principles

- Calm, dense, fast. Content first, chrome recedes. No decoration that doesn't carry meaning.
- Mobile is first-class. Every feature works on a phone, and it's not a reduced desktop.
- Instant. Interactions respond on the same frame, and animations are short (≤200ms) and never block.
- One look: BoardUI's components (neutral greys, a blue accent, Inter) with Linear's restraint around them. See References.

### Personality

Bica is a professional tool with a little warmth, never a cartoon. The warmth comes from its name, coffee, and shows only while you wait on something.

- Settled: no mascot. No faces, filled illustrations, blush, confetti, or bright color fills.
- Settled: actions, navigation, and labels use plain Lucide icons and plain words. Starting a session is a plain icon, a failure says "Failed", and a button says "Commit".
- Settled: coffee lives in status. Today that is the working line (a cup with rising steam or filling, and phrases like "Pulling a shot") and the sounds.
- Open: how far coffee goes past the working line. Calm keeps it there. Warm gives a few more states their own cup, drawn as Lucide's line cup in `currentColor` with the accent only on what moves: a puff and a hop when a run finishes, a cup that tips over when it fails, steam that holds while it waits on you, a tamper while compacting. Either way, a moment plays only when you saw the change, and one change gets one moment.

## Stack

- Tailwind v4 is configured in CSS, with no config file. `packages/client/src/App.css` imports the kit's `packages/ui/src/theme.css` (BoardUI's tokens, exactly), scans `packages/ui/src` with `@source`, and adds Bica's own tokens and overrides in its `@theme`. Reusable class groups are `@utility`.
- Shared components come from `@bica/ui` (`packages/ui`), BoardUI's look on UI SDK's behavior. Read its [AGENTS.md](../packages/ui/AGENTS.md) before adding one. Platform features still come first inside it: `<dialog>`, `popover`, CSS anchor positioning, `<details>`, `field-sizing: content`, view transitions.
- Components live in their feature's folder, such as `packages/client/src/sessions/`, and building blocks with no app knowledge (buttons, inputs, menus, toasts, icons) in the component library, `packages/ui`, imported as `@bica/ui/<folder>/<Name>`. `packages/client/src/ui/` keeps only what holds app state or app knowledge, such as the per-device settings and the error reader.
- Third-party views (`@pierre/diffs`, `@pierre/trees`) are themed through their CSS variables, not Tailwind classes. Files and diffs take their options from `packages/client/src/files/pierre.ts`, so a diff splits, numbers its lines, and themes the same everywhere, Markdown's code blocks included.

## Building blocks

By job. Parts come from the component library in `packages/ui` (`@bica/ui/<folder>/<Name>`) unless the table names a client path. Reach for these before styling a raw `<button>` or `<input>`. If two places style the same control by hand, it belongs in the library.

| Job | Parts |
| --- | --- |
| Actions | `Button` (`@bica/ui/button/Button`: variants `primary`, `secondary`, `soft`, `ghost`, `danger`; sizes `xs`, `compact`, `small`, `medium`; `loading`; `round`), an icon-only one is `<Button square>`, named by its `title`, and `buttonClass()` dresses links and triggers, `CopyButton` (the icon turns into a drawn check, no toast), `Kbd` (`@bica/ui/kbd/Kbd`, BoardUI's grey pill, `subtle` on a white surface; hidden on touch) |
| Fields | `Input` and `fieldFrame` (`@bica/ui/input/Input`, BoardUI's filled grey field; `size` `small` is 32px, `medium` 36px), `Textarea` (`@bica/ui/textarea/Textarea`, the same field over several lines; `autoResize` grows it as you type), `TextField` (`@bica/ui/text-field/TextField`, a labelled field whose check draws in when the value looks right and that turns red with the reason when it doesn't; `checkKey` in `models/keys.ts` checks an API key), `InlineInput` (rename in place), `Select` (`@bica/ui/select/Select`, BoardUI's white trigger and menu, from `items`), `Switch` (`@bica/ui/switch/Switch`, BoardUI's blue gradient pill; `size` `sm` or `md`), `CheckMark` (the box or dot of a checkbox or radio row), `SegmentedControl` (`@bica/ui/segmented-control/SegmentedControl`, a radio group: a sunk tray with a raised thumb; `size="small"` in menus and toolbars), `Tabs` with `TabsList`, `TabsTab`, and `TabsPanel` (`@bica/ui/tabs/Tabs`, BoardUI's pill tabs over a panel, a thumb sliding to the picked one; `variant` `blue` or the quieter `gray`) |
| Lists and menus | `MenuPopover` and `MenuPopoverSearch` (`@bica/ui/menu-popover/MenuPopover`), `optionClass`, `OptionList` (`@bica/ui/option/Option`; its hover fill glides from row to row), `OptionGroup`, `NoMatches`, `CheckMark` (`@bica/ui/check-mark/CheckMark`), `ContextMenu` with `MenuButton`, `Summary` and `summaryClass` (the row of a `<details>`), `Chevron` |
| Surfaces | `Dialog` with `DialogContent`, `DialogHeader`, `DialogBody`, and `DialogFooter` (`@bica/ui/dialog/Dialog`, BoardUI's modal; `open` and `onOpenChange` drive it), `confirmAction` (a yes or no question in a `Dialog`), `Drawer` (`@bica/ui/drawer/Drawer`, a panel that slides in from an edge and swipes away: the sidebar and side panel on the phone), `Popover` with `PopoverSearch`, `SettingsCard` with `SettingsRow`, `SettingsToggle`, `addRowClass` and `addTileClass`, and `valueClass` (`@bica/ui/settings-card/SettingsCard`: a group of settings as BoardUI groups them, a grey tray with its title and note holding a white card of rows, ending in a + Add row on a dashed tile when it holds a list; `valueClass` is a read-only value in a grey field), `List` and `rowClass` (`@bica/ui/list/List`, a list of rows on a page in the same tray as `SettingsCard`: an optional title, a white card of rows, and a grey note), `CodeBlock` (`@bica/ui/code-block/CodeBlock`, code, a command, or output as BoardUI's docs show code: a grey tray with a label and a copy button, holding a white card; Markdown's code blocks take the same look from the `code-tray` and `code-card` utilities), `Strip` (one line on a tray: an icon, a label, an action), `Empty` (a quiet message, or with `icon`, `title`, and `action` a small empty state; `tray` sets it on the grey tray, in place of an empty list), `Failed` |
| Pages | `PageHeader` (a page's title, what the page is for in one muted line, and its actions), `PageBody` (the scrolling column under it) |
| Status | `Counter` (`@bica/ui/counter/Counter`, BoardUI's small grey pill for a count or an age at the end of a row; `counterClass()` for a span that can't be one), `Spinner`, `ThinkingLoader`, `Badge` with `badgeClass` (`@bica/ui/badge/Badge`, BoardUI's chip: a tinted label such as Waiting, Failed, Open #42; the app uses `variant="caption"`, with `blue` for what wants you, `lime` running or open, `yellow` warn, `rose` failed, `purple` merged, `neutral` the rest), `Alert`, `toast` with `.success`, `.error` (takes whatever was thrown), `.info`, `.loading`, `.promise`, and `.dismiss` |
| Numbers | `RollingNumber` (digits roll when it changes), `Progress` (`@bica/ui/progress/Progress`; for how much of a limit is used, `tone` is `plain`, then `warn` near it and `danger` at it), `Breakdown` (a total split into ranked parts with a gliding bar) |
| Keyboard | `createActiveOption` (`@bica/ui/option/listKeys`) (a list a search field drives, as a combobox: ↑ and ↓ move a highlight that wraps, Enter picks, focus stays in the field), `moveFocus` (menus and tabs whose rows take focus: arrows step and wrap, Home and End jump) |
| Motion helpers | `createHighlight` (the gliding hover fill), `createFlip` (rows glide to their new place), `createSortable` (drag to reorder on `@dnd-kit/dom`), `createDropZone` (files dragged over fan out as little documents), `arrive` (text the fast model wrote fades in with an accent tint) |
| Helpers | `createStopwatch` and `formatLive` (`time.ts`, live timers hidden until a wait gets long; the per-second `tick` is enough for anything else), `formatDuration` ("42s", "3m 07s", "1h 05m"), `formatTokens` and `formatCost` (`format.ts`), `stored(key, default)` (a per-device setting saved as `bica.<key>` in `localStorage`), `matches(query, ...texts)` (`search.ts`, for any list a search field filters), `isTouch()` (`layout.ts`, to focus a field only where no keyboard would cover the page) |

### Using them

- Button variants: `primary` (a blue gradient) for the one main action of a view, `secondary` (white, on a hairline, with a small shadow) for the usual action on a page, a card, or a strip, `soft` for a main action that stays on screen, like commit, `ghost` for toolbars and rows, and `danger` to end something live, like a call.
- A view has at most one `primary` button: the composer's send button wherever there is a composer. Another main action near it is `soft`.
- Overrides go through `class` and must not fight the base (no second `h-*`, `px-*`, `gap-*`). Add a variant or size instead. Longhands like `rounded-r-none` or `pl-*` are fine, since Tailwind orders them after the shorthand.
- Buttons, selects, summaries, tabs, menu items and checkbox labels get `cursor: pointer` from a base rule in `App.css`, since Tailwind v4 dropped it. Don't add `cursor-pointer` by hand.
- Icons are [Lucide](https://lucide.dev/icons), 16px unless `class` sizes them, stroke 1.75, from `@bica/ui/icons/icons`. Lucide is the one icon set, the kit's too. Never hand-draw an SVG icon: import the shape from `lucide` and add one line there. `lucide-solid` is built for Solid 1, so a small wrapper draws the shapes. The animated coffee cups are Lucide's cup with moving parts, built the same way.

### Shells

- A modal is a `Dialog`: BoardUI's white panel, a bottom sheet on touch phones, with a titled header, a round close button, a body that scrolls under a soft fade, and its actions at the bottom end. The command palette is the one exception, since it fills the phone screen.
- A question before a destructive action is `await confirmAction(...)`, never `window.confirm()`: the Mac and iPhone apps' web view answers that with false at once, without showing anything.
- A menu that opens from a button is a `MenuPopover`: a white card on a grey tray under (or above) its button, a sheet on the phone. A popover that explains or edits something in place is the kit's BoardUI `Popover`. Its rows go in an `OptionList`.
- On the phone, the sidebar and the side panel open in a `Drawer`.
- Menu and picker rows are 32px (`optionClass`). The sidebar's links are 36px and its tree rows 32px, and the transcript's rows 28px. Pickers driven from a search field (the project menu, ⌘K) fill the row the keyboard is on (`data-active`) instead of gliding.
- The composer is BoardUI's Composer Panel built from free parts: a grey tray (`trayClass`) floating over the transcript, holding the white box. Notes above the box (parent in charge, watched by, stuck, queued prompts) sit on the tray as `Strip`s, and where the session runs (branch, folder, the context chip) or, for a new session, the project and folder pickers sit on the tray under it. The call bar takes the box's place in the same tray. While the box is empty, the send spot is a round `secondary` button, as BoardUI's mic.
- In the transcript, your prompts are raised white cards on a hairline, the agent's replies stay bare prose, and tool calls and thoughts stay plain rows. What a call opens to (its command, arguments, output) is a `CodeBlock` per part, as are Markdown's code blocks and a compaction's summary. A failed turn is a row, not a card, with BoardUI's red notification circle as its icon.
- A request card (a question, an approval) is a grey tray holding a raised white sheet. A question's options are BoardUI's radio and checkbox cards: white cards on a hairline whose `CheckMark` fills with the blue gradient when picked.
- A page that isn't a session (Schedules, Artifacts, Dreams, Settings) is a `PageHeader` over a `PageBody`, under a `TopBar bare`. Its lists are `List` trays, one per group (Dreams has one per project, titled with it), and an empty one is an `Empty tray`; Settings groups its rows in `SettingsCard` trays. A bot's Watching strip is the same tray above its transcript, opening to a white card of sessions. A row's actions are `secondary` buttons, as in BoardUI's settings, and an action that only shows on hover is `ghost`. A page under another one (an artifact, a proposal) has the parent's name as a link before its title in the top bar.
- An empty list is an `Empty` with an icon, a title ("No schedules yet"), a line on how to get a first one, and at most one secondary action. A missing item (an artifact, a proposal, a bot, a page) is an `Empty` with a title ("… not found"), why, and a way back.
- A session's status is one ring family (`StatusDot`): the same size and stroke, and each state differs in shape as well as color. Idle is an empty ring, running a spinning arc, waiting a ring with a centre dot and a breathing halo, done a filled ring, and failed a ring with an x. The spin is progress, so it always plays; the halo is `motion-safe` only.
- Two kinds of switcher, each with one job. `Tabs` in a header switch what a column shows (the side panel's Changes and Files), in the `gray` variant, since the accent is kept for what needs you. A `SegmentedControl` picks a mode in place (the theme, a file's view).
- Errors that block a form show as an `Alert` in place; failures with nowhere to show go to `toast.error`. `errorText` turns whatever was thrown into its message. Give `Alert` the message as plain text: when it carries a raw response, such as `403 {"error":…}`, `readError` pulls out the readable line and the Alert folds the response away, pretty printed. Servers should still turn an error they know into a sentence that says what to do, as `connectors/composio.ts` does.

### Loading and busy

One look per kind of wait, so a wait reads the same everywhere.

- Something is working: the `Spinner`, eight rays lit in turn (`ThinkingLoader` is the spinner and a label that rolls to the next step and settles on a check). It is the only spinner; the sidebar's status ring and the toast's arc are status shapes, not spinners. The agent's own turn is the exception: the working line shows a coffee cup (see Personality).
- A label for work in progress shimmers (`shimmer`): Working, Compacting context, Waiting for the result.
- An action in flight is a `loading` button: the leading icon becomes the spinner and the label shines. It isn't `disabled`, which says "you can't" rather than "it's happening".
- Data on its way shows nothing: the frame of the page with blank areas. Most data is cached or quick, and a skeleton or spinner that flashes for a moment reads slower than nothing (affectUI's Shimmer Loader draws the line at about 300ms).
- A wait that gets long shows a live timer (`formatLive`), not a bigger spinner.

## Tokens

Tokens are defined once with `light-dark()`. Light and dark follow the system unless Settings → General → Appearance forces one (per device, `packages/client/src/ui/theme.ts`). Forcing sets `data-theme` on `<html>`, which pins `color-scheme`, and an inline script in `Document.tsx` applies it before first paint. Anything themed must follow `color-scheme` (`light-dark()`), never `prefers-color-scheme` directly.

### Color

Only these exist. Tailwind's palette is removed, and the `bica/color-tokens` lint rule fails on its names (`bg-red-500`, `text-white`) on raw values (`bg-[#fff]`), and in the app on any color, shadow, or text name `@theme` doesn't define, which it reads from `App.css`. A new color goes in `@theme` and here.

- Layers: `ground`, `frame`, `bg`, `panel`, `surface`, `well`, see Layers below. `backdrop` dims the page behind a dialog or drawer, and `paper` is plain white for a page that brings its own colors, like an HTML preview.
- Fills and lines: `hover` (a wash, so it shows on the page and the ground alike), `active` (a picked row, a pressed or soft button, a field), `line`, `line-strong`. In dark they are all washes of white, so they show on every layer.
- Text: `fg`, `muted` for anything secondary, and `faint` for icons that only decorate, never text.
- Meaning: `accent` (blue, what wants you: an unread run, a question, a link), `running` (green), `warn` (amber), `danger` (red), `merged` (purple, merged pull requests), and `added` and `removed` (blue and orange, GitHub's colorblind pair) for anything that counts a diff: diff lines, file letters, and the +/− counts in the side panel and the transcript.
- `muted` and every meaning color except `warn` keep AA (4.5:1) as text on the page, the ground, and a card in both themes. `warn` is a yellow, so it is for fills and dots, and warn text uses `warn-ink`. Small colored text on a tint of its own color (a tag, the sidebar's running clock) uses the `-ink` shade: `accent-ink`, `running-ink`, `warn-ink`, `danger-ink`, `merged-ink`, which keep AA on the tint too.
- Filled buttons: `on-fill` is the text on one, and `bg-button-primary` (a utility in `App.css`) draws the primary button's blue gradient from the `primary-*` and `fill-disabled-*` stops.
- `thumb`: the raised thumb of a segmented control.
- Color is for what needs you. An icon or a meter that only labels or measures stays `fg` or `muted`, like the bot icon or a plan bar under its limit; it turns `warn` or `danger` when it needs you.
- Bot colors: `bot-blue`, `bot-teal`, `bot-green`, `bot-olive`, `bot-amber`, `bot-rose`, `bot-plum`, and `bot-slate`, one per name in `packages/shared/src/bots.ts`. A bot's color is identity the user picked, so it fills only the bot's mark, a tile with a white letter, and never text, status, or rows. They share a lightness and differ in hue, dark enough for the white letter to pass AA in both themes.
- Light mode is BoardUI's neutral greys. Dark mode is a dimmed dark: the page is a grey near `#1c1c20` rather than black, with the ground a step darker, after [GitHub's Dark Dimmed](https://github.blog/changelog/2021-04-21-dark-dimmed-theme-is-now-available-on-github/): it is easier on the eyes for long reading, and shadows and raised surfaces still show. Pierre's diffs take the same background (`--diffs-dark-bg` in `App.css`), so code doesn't sit in a black hole.
- Copper is the brand outside the app (the logo, the Mac launcher, the artifacts' `bica` theme), never a token in it.
- Selection is tinted with the accent. Replies wrap with `text-wrap: pretty` (no lone last word), and headings with `balance`.

### Layers

From the ground, a surface steps toward you.

- Ground (`ground`): the window behind everything. The sidebar and the side panel sit flat on it.
- Page (`bg` with a `frame` edge): the one raised surface, where you read. See Layout.
- Panel (`panel`): solid, for toolbars and BoardUI's grey tray that holds a white card: a menu's, a settings group's, a list's, code's, the composer's, and a question's, and the side panel's sections. In dark, page, tray, and card each step up about the same, so a tray reads on the page and its card in the tray.
- Raised (`surface`): what you act on or what floats: cards and lists, the composer, menus, dialogs.
- Wells (`well`): what sits sunk in its holder: inline code and table heads. Trays that hold a white card (settings, lists, code, the composer, a question) are `panel`, so they stay opaque. It is a wash, not a grey, so it reads as one step in on any layer.
- Stack at most two steps. A well in a raised card is fine; a card in a well in a card turns muddy.

### Radius

Only these exist. Tailwind's others are removed, and the `bica/radius-tokens` lint rule fails on them and on raw values.

- Controls by height: `rounded-sm` (4px) for swatches, inline code, and badges, `rounded-md` (6px) for rows and controls up to 28px, and `rounded-lg` (8px) for 32px+ controls, chips, and strips.
- Surfaces by role: `rounded-card` (10px) for cards, lists, menus, popovers, dialogs, and code blocks, `rounded-sheet` (16px) for your prompts, the composer's box, a code tray holding a card-round card with `p-1.5`, and bottom-sheet tops, and `rounded-tray` (20px) for drawers and a tray holding a sheet-round card with `p-1` (a settings group, a list, a question, the composer).
- `rounded-cell` (2px) for the smallest pieces of a meter: cells of the context field, segments of a bar or a sparkline.
- `rounded-full` for round buttons, dots, and bars.
- Nested corners are concentric: inner radius = outer radius − the padding between them. A `rounded-card` with `p-1` holds `rounded-md` rows.

### Shadows

Only these exist, since Tailwind's are removed. In dark mode they get darker, so they still read.

A shadow goes on what floats over content (menus, popovers, dialogs, sheets, drawers, toasts, drag ghosts, the composer and the call bar), on controls that stand up from their surface, and as a one-pixel contact line (`shadow-raised`) under a white card on the page or in a grey tray. Headers have no line under them. In dark mode, raised controls also catch a pixel of light on their top edge.

- `shadow-raised`: resting on the page.
- `shadow-control`: a control that stands up from its surface: a `secondary` or `primary` button, the thumb of a segmented control or a switch.
- `shadow-float`: the composer and the call bar, floating over the transcript that scrolls under them.
- `shadow-menu`: menus, popovers, the toast.
- `shadow-sheet`: dialogs, bottom sheets, drawers.

### Heights

Controls and rows step 24 · 28 · 32px (`Button` sizes `xs` · `compact` · `small`, with BoardUI's 36px `medium` above; the transcript's rows are 28px), and bars (top bar, panel and dialog headers) are 48px. On touch, anything tappable grows to 44px (`touch:h-11`). Padding inside follows the height: `px-1.5` in 24–28px rows, `px-2.5` in 32px+ controls and strips.

### Type

Sizes are defined by role in `@theme`, and Tailwind's own sizes (`text-sm`, `text-xl`…) and families (`font-sans`, `font-serif`) are removed. Each size carries its line height. Pick by what the text is, not how big it should look.

- `text-meta` (12px): times, counts, hints, small-control labels. The floor: nothing smaller.
- `text-ui` (14px): everything you click or scan. The body default.
- `text-code` (13px): code blocks, tool output, diffs, terminals.
- `text-read` (16px, 1.65): the conversation (agent replies, your prompts, the composer) and touch inputs, since iOS zooms below 16px.
- `text-title` (20px): a page's title, in its `PageHeader`.
- `text-display` (24px): one big number or greeting per screen.
- `font-ui` (Inter) for everything, the agent's replies too, and `font-mono` (Atkinson Hyperlegible Mono, self-hosted in `public/fonts/` so code looks the same on every device and the terminal can measure its cells) for code, paths, diffs and terminals. Markdown headings scale in `em`.
- Weight is separate from size: `font-medium` for labels and titles, `font-semibold` for emphasis in a row, and `font-bold` for headings in a reply.
- The `bica/type-tokens` lint rule (`lint/bica.js`) fails on removed Tailwind names, on BoardUI's scale names (`text-body-medium`), and on raw sizes like `text-[13px]`. A new role goes in `@theme` and here, not inline.

## Motion

Hover and press take about 150ms, and panels and sheets at most 200ms. `ease-out` is a strong curve (`cubic-bezier(0.23, 1, 0.32, 1)`), drawers and sheets use `ease-drawer`, and `ease-spring` overshoots a little, for things springing back, like a toast swiped too short.

- Entrances only: closing is instant.
- Fades stay under reduced motion, and movement is `motion-safe`.
- Don't animate what you do 100+ times a day or from the keyboard: switching sessions, shortcuts, list navigation.
- A change plays only when you saw it happen, never on load or when you switch sessions.

### Patterns

- Buttons sink to 97% while pressed and spring back in 150ms (`@bica/ui/button/Button`), but not while `loading`.
- The hover fill of menus and option lists glides to the row under the pointer (`createHighlight`, built into `OptionList`), while keyboard moves land at once.
- Sidebar rows glide to their new place when the order changes, as with a new session, one archived, or a filter picked (`createFlip`, also the ranked rows of a `Breakdown`), but not when switching sessions.
- Toasts slide in from the top edge, stack with the older ones peeking out below, fan into a list on hover, focus, or a tap, and swipe away sideways or up.
- Text the fast model writes in place, like a session title or a commit message, fades in with an accent tint that settles over about a second (`arrive` in `@bica/ui/motion/arrive`, or `createArrival` for a ref that plays it on each change). Otherwise the swap is instant and easy to miss. The idea comes from [How I make apps feel premium](https://youtu.be/MXLF8b15GhQ), which starts with feedback for an AI summary.
- A prompt the agent takes slides from its queue line into the transcript (`sessions/queue-glide.ts`).

### Utilities

In `App.css`:

- `pop`: menus, popovers, dialogs fade and grow in (from `transform-origin`; modals stay centred).
- `sheet`: phone bottom sheets slide up (`max-md:sheet md:pop` when a surface is both).
- `appear`: things that turn up on their own (a question, a queued prompt, a warning) fade and settle.
- `expand`: on a `<details>`, opens smoothly instead of snapping.
- `fold`: a part unfolding in place (grid rows from 0fr), with one child. Set `data-open`, and `inert` while closed. Closing is instant.
- `swap-in`: an icon replacing another in place blurs and grows in (a tool call's spinner becoming its icon).
- `roll-in` / `roll-out`: a character or label rolling in where another was, from below when a value grows and from above when it shrinks (set `--roll-from` negative). `RollingNumber` and `ThinkingLoader` use them.
- `morph`: a box whose width JS sets to its content glides to the new size.
- `glide`: the segmented thumb sliding between options. Its leading edge runs ahead, so it stretches a little and settles.
- `shine` (in the kit's theme): busy content, text and icons alike, dims under a sweeping band of light (a busy `Button` with no icon). It is a mask, so the control's fill stays. It stays under reduced motion.
- `draw`: an SVG stroke drawing itself in (give the path `pathLength="1"`), like the check of a finished toast. `DrawnCheckIcon` is Lucide's check with it.
- `stream-in`: a block of a streaming reply fading (and unblurring) in, laid out like `contents`.
- `cell`: a cell of a field or meter. A new fill sweeps through cell by cell (`--i` is its index), and `data-busy` makes it breathe in a wave while work runs (a fade under reduced motion, since it's progress).
- `animate-breathe`: a halo swelling around a dot that waits on you (a session asking a question). It is `motion-safe` only, since the ring shape already says it.
- `animate-ray`: the rays of the `Spinner`, lit one after another, so it turns without rotating.
- `animate-steam` and `animate-fill`: the working cup's wisps rising one after another, and the cup filling from the bottom.
- `animate-nudge`: a small shake every few seconds, for the context chip of a session that grew too big.
- `context-target`: a row held on touch sinks and darkens until its context menu opens.

## Sound

Sounds are short and synthesized with Web Audio, with no audio files: a chime when a session stops running, and a cheer for a compaction. One plays per change across open tabs. Settings → General → Appearance turns them off per device.

## Layout

What each screen size shows is in [layout.md](./layout.md): phone is below `md`, tablet `md` to `xl`, and wide screen from `xl`, Tailwind's default breakpoints. State lives in `packages/client/src/ui/layout.ts`.

- From `md`, the page is the one raised surface, after Linear: the sidebar and the side panel sit flat on the grey ground (`bg-ground`), with no card or border of their own, and the page is a white card in front of them with a hairline edge (`border-frame`), a 10px radius, and an 8px inset. The ground is darker than the page in both themes, so the page always reads as in front. On phone the page fills the screen with no edge.
- The sidebar stays quiet so it doesn't compete with the page: the row you're on gets a grey fill, not the accent. Counts and ages at the end of its rows are `Counter`s, as in BoardUI's sidebar, and it ends in BoardUI's filled account card: the server and the plan account, with the usage ring inside it.
- The side panel's Changes tab groups its parts as Settings does, in grey trays holding white cards: the branch over the commit box, each list of changes under its title and totals, and Commits. The Files tab is one tree, flat on the ground like the sidebar's.
- The command palette is BoardUI's: a white card on a hairline with a deep shadow, the search on top, row shortcuts as `Kbd` pills, and a footer with the keys that drive it, hidden on touch.
- Toggles sit in the page's top bar.
- Hiding or showing a column slides it (200ms, motion-safe): a hidden column is zero wide, not removed, and its content keeps its width so it moves instead of squeezing. Only the toggle animates; dragging an edge or resizing the window stays instant (`sliding` in `layout.ts`).
- Columns resize by dragging their inner edge (arrow keys when focused, double-click resets). Widths are bounded per column and by the window: the centre column always keeps 400px, and the rendered width is re-clamped when the window shrinks (`layout.ts`). Column wrappers are `shrink-0 min-w-0` and their contents `overflow-hidden`, so inner content can't push a column wider.
- Overlays have a backdrop and make `main` inert. Navigating closes them.
- Scrollbars that stay visible (a mouse, or macOS set to always show them) are a thin thumb with no track, from a base rule in `App.css`, so a panel never grows a grey gutter.
- Transcript and composer share one centered column (`chat-column`, max 720px; 12px side padding on phone).
- On phone, expanded tool output, thoughts and diffs have no height cap, wrap long lines and drop the indent: the transcript is the only scroller. Desktop caps them and scrolls inside.
- Diffs are unified on phone, split allowed on desktop.

### Context menus

Right click (or the menu key / Shift+F10, or a long press on touch) opens a menu on the thing under the pointer: a session row, a workspace header. One `ContextMenu` is mounted in `App.tsx`; any element opts in by spreading `contextMenu(() => items)` (`@bica/ui/context-menu/ContextMenu.tsx`) and adding the `context-target` class (no iOS callout or text selection on long press).

- Items are read when the menu opens, so they can look at current state. An item is `{ label, icon, onSelect, danger?, disabled?, hint?, keys? }`; `'separator'` splits groups. `disabled` can be a string, shown as the reason on hover, `hint` explains the item on hover, and `keys` shows a shortcut on the right.
- It grows in from the pointer, and outside press, Esc, scroll, and resize close it. It is a manual popover, since light dismiss would close it on the right click's own pointerup.
- A long press is hard to discover, so on touch the busiest rows (sessions) also show a "⋯" `MenuButton` with the same items. Swipe actions are not used, for the same reason.
- Keep menus short and put the most common action first. Everything in a menu should also be reachable some other way, since touch and keyboard users may never open it.
- File rows are Pierre trees, which draw their own "⋯" on hover (always on touch) and open this same menu.

### Mobile checklist

- `viewport-fit=cover` and `env(safe-area-inset-*)` padding.
- `interactive-widget=resizes-content` and `100dvh`; the composer sits on the keyboard.
- Inputs at least 16px so iOS doesn't zoom.
- Touch targets at least 44px; hover styles only under `@media (hover: hover)`.
- `overscroll-behavior: contain` on scroll areas.
- Enter inserts a newline on touch devices; send with the button. On desktop, Enter sends, Shift+Enter newlines.
- `touch:` variant (`pointer: coarse`) for touch-only sizing.
- `theme-color` meta matching `bg`.

## Accessibility

- Semantic HTML first (`nav`, `main`, `aside`, `button`, `a`); ARIA only to fill gaps.
- Visible `:focus-visible` everywhere; full keyboard operation. Text fields show focus as a darker frame with a soft accent ring (`fieldFrame`), and option rows fill with `active`; everything else gets the accent outline.
- Tabs follow the ARIA tabs pattern: arrow keys move between them, and only the picked one is in the Tab order. A search field that drives a list is a combobox naming the row it's on.
- Dialogs and sheets trap focus, close on Escape, and hand focus back (UI SDK's Dialog and Drawer do this).
- Respect reduced motion for decorative motion. Settings → General → Appearance → Motion (System, Full, Reduced; per device, `packages/client/src/ui/motion.ts`, which sets `data-motion` on `<html>`) can override the system setting, which the kit's `motion-safe`, `motion-reduce`, and `reducedMotion()` follow, like the theme: it sets `data-motion` on `<html>`. So gate CSS with Tailwind's `motion-safe:` / `motion-reduce:` (redefined in `App.css` to follow it) and JS with `reducedMotion()`, never `prefers-reduced-motion` directly. Progress signals (spinner, `shimmer` on running work) stay on: they carry state, and the author runs macOS with reduced motion on.
- Text contrast WCAG AA in both themes; status is never color-only (pair with label or shape).

## Checking the UI

### Test data

Screens are drawn against kind data, so check them against the worst realistic data too: long names, missing fields, huge counts, non-Latin text. In development, pick one under Settings → Test data, or open any page with `?data=worst` (or `demo`, `empty`, `one`, `huge`, or `live` for real data). A small switch in the bottom right corner changes it, – hides it until a reload (for screenshots), and × turns it off. It stays on for the tab across navigation and reloads.

- The test data stands in where topics are read (`useTopic`), so every screen gets it. It never reaches the server or the cache on the device.
- The whole app has test data, in `packages/client/src/fixtures/`: the sidebar (sessions, projects, terminals), the transcripts, and the side panel (git status and files). In `demo` and `worst`, models (with list prices), providers, plan usage (limits near and at the cap), and each live test session's context have test data too (`usage.ts`), and Compact and Clean up play out on them. The other modes keep those live.
- Transcripts go through the same projection as live data, so opened rows load their details. In `demo` and `worst`, a few sessions play out live: one runs on a loop, one waits on a question, and one holds every kind of finished row.
- Demo data doubles as screenshot data: `/s/demo-shortcuts?data=demo` shows one session from prompt to reply, with its changes and diffs on the right.
- Commands are held back while it's on: they are logged to the console and never answer. Reads with test data (step details, files and diffs in the test data) answer from it; other reads go to the server.

### Debugging Solid updates

When something doesn't update, updates too often, or is slow, record what happened instead of guessing. Do the same to check that a change didn't add extra updates. The reports name signals, memos, and effects by their `{ name }` option.

- On the dev server, `diagnostics: true` in `packages/client/vite.config.ts` turns on `/__solid/diagnostics`. It needs an open page connected to the dev server, for example through `agent-browser`.
- `GET /__solid/diagnostics` returns the status and how many pages are connected.
- `POST` it `{"method":"begin"}` and later `{"method":"end"}` to record everything in between.
- `{"method":"whyDidRun","params":{"name":"<scope name>"}}` lists each time one named signal, memo, or effect re-ran during the recording, and `{"method":"costs"}` returns the cost tables.

## References

### Skills

Emil Kowalski's design-engineering skills ([emilkowalski/skills](https://github.com/emilkowalski/skills)) set the bar for motion and polish here. Read them before motion work:

- [emil-design-eng](https://github.com/emilkowalski/skills/blob/main/skills/emil-design-eng/SKILL.md): when to animate, easing, durations, press feedback, origin-aware popovers.
- [find-animation-opportunities](https://github.com/emilkowalski/skills/blob/main/skills/find-animation-opportunities/SKILL.md): where motion helps, and the gate that rejects most candidates.
- [improve-animations](https://github.com/emilkowalski/skills/blob/main/skills/improve-animations/SKILL.md) and [review-animations](https://github.com/emilkowalski/skills/blob/main/skills/review-animations/SKILL.md): audit and review existing motion.

The repo's `frontend-design` skill (`.agents/skills/`) covers visual direction and typography.

### Apps

Use [mobbin.com](https://mobbin.com) for real app screens and flows; its [MCP server](https://docs.mobbin.com/mcp/features) lets an agent search it. [Refero](https://refero.design) covers web and SaaS. Screenshots of other agent UIs are in [inspiration/](./inspiration/README.md).

| Area | Look at | Take |
| --- | --- | --- |
| Chat | ChatGPT, Claude, Codex, Cursor | Prose replies without bubbles, user message as a pill, composer as the hero |
| Layout, navigation & density | Linear | The page in front and the sidebar a step back, quiet active states, few soft borders, keyboard-first |
| Panels & diffs | Zed, Conductor, GitHub | Collapsible panes, compact file tree, readable mobile diffs |
| Polish | Raycast, v0 | Motion restraint, typography, empty states |

### Component kits

React kits whose look is close to Bica's: calm, exact motion that explains a change. Look here first when designing a new agent surface.

- [BoardUI](https://www.boardui.com): the components' look: neutral greys, the blue primary gradient, white secondary buttons on a hairline, Inter, and its type sizes behind the roles. `packages/ui` ports it onto UI SDK with its own tests (`packages/ui/AGENTS.md`), and the app draws its components from there.

- [affectUI](https://www.affectui.com): components for AI products, the closest match to what Bica shows: tool calls, approvals, agent inboxes, context windows, model pickers, usage meters, toasts. Much of Bica's finish comes from it: `RollingNumber`, `Button loading`, the toast stack, `ThinkingLoader`, the Activity header, question cards, the context field, ⌘K, and the sidebar's clocks. Docs for every item are in `https://www.affectui.com/llms-full.txt`, and the source of the free ones in `https://www.affectui.com/r/<name>.json`.
- [Arc](https://uiarc.dev): a wider kit, from inputs and charts to whole blocks, in the same spirit. Docs for every item are linked from `https://uiarc.dev/llms.txt`. Its [model picker](https://uiarc.dev/components/blocks/model-picker) morphs one pill to the new model's width.

How to read them:

- Each item's Motion, Accessibility, and "When not to use" notes are worth more than its props.
- Free items come with source: read their keyframes, easing, and durations. Pro items have none, but their demo pages run the real thing: open them with `agent-browser`, interact, and read computed styles and `document.getAnimations()`.
- Port the idea, never the code: they are React, Bica is Solid. Bica's tokens, radii, type roles, and motion rules win over theirs.
- Not taken: big flashy illustrations, and pills where a word does. The working state is a shimmering word, not a capsule.

### Linear

Linear has no public kit, but its taste is the second half of Bica's look: BoardUI gives the components, Linear the layout and the restraint around them. Its posts on its two redesigns say what it chose and why:

- [A calmer interface for a product in motion](https://linear.app/now/behind-the-latest-design-refresh): what helps orient you recedes so the page where you work comes first, the sidebar a few notches dimmer, fewer and smaller icons, and structure "felt, not seen", with fewer, softer borders.
- [How we redesigned the Linear UI](https://linear.app/now/how-we-redesigned-the-linear-ui): the inverted L of sidebar and header around the content, alignment across the sidebar, and layers built from opacities of black and white.
- [A design reset](https://linear.app/now/a-design-reset): why a product that grows needs its surfaces redone now and then.

Add links here as we find good references.
