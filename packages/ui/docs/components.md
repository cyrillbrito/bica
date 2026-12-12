# Components

The components in `@bica/ui`: what each one is built on, and where it departs from BoardUI or UI SDK. Read it before building a component, so you reuse what exists and keep the same names. How they look is in [design.md](design.md).

## Catalog

Each folder in `src/` holds one component and its test, and its stories live in `packages/ui-lab/stories/` under the same folder name. Components with behavior wrap a UI SDK component and keep its part names, so UI SDK's docs still apply to them.

| Component | UI SDK | BoardUI |
| --- | --- | --- |
| `Button`, `IconButton` | Button | button, icon-button |
| `CloseButton` | Button | close-button |
| `Spinner` | Progress with no value | spinner |
| `Input` | Input, InputGroup, InputClear | input |
| `Textarea` | Textarea | textarea |
| `Field` and its label, description, error, set, legend, and group | Field | the label and hint parts of input |
| `Checkbox`, `CheckboxGroup` | Checkbox, CheckboxGroup | checkbox |
| `RadioGroup`, `Radio` | RadioGroup, Radio | radio |
| `Switch` | Switch | switch |
| `SegmentedControl` | SegmentedControl | segmented-control |
| `Tabs`, `TabsList`, `TabsTab`, `TabsPanel` | Tabs | tabs (PillTabList, PillTab) |
| `Select` | Select | select |
| `Tooltip` | Tooltip | tooltip |
| `Popover` | Popover | popover |
| `MenuPopover`, `MenuPopoverSearch` | none, Bica's | none |
| `OptionList`, `optionClass`, `OptionGroup`, `NoMatches`, `createActiveOption`, `moveFocus` | none, Bica's | none |
| `CheckMark` | none, Bica's | none |
| `Dialog` | Dialog | modal |
| `Drawer` | Drawer | drawer |
| `Toaster`, `toast` | none, Bica's stack | toast |
| `Progress` | Progress | progress |
| `Divider` | Separator | divider |
| `Card` | none | the card recipe in the `boardui` skill |
| `Badge` | none | chip |
| `Counter`, `counterClass` | none | badge (Counter) |
| `Kbd` | none | kbd |
| `Alert` | none | notification, set flat in the page |
| `TextField` | Field, Input | the input's label and hint, with affectUI's check |
| `SettingsCard`, `SettingsRow`, `SettingsToggle`, `addRowClass`, `addTileClass`, `valueClass` | none | the grey tray holding a white card, from the home page's widgets |
| `List`, `rowClass` (`list/`) | none | the grey tray holding a white card, as `SettingsCard`, with rows as list items |
| `CodeBlock` and the `code-tray` and `code-card` utilities | none | the code tray of BoardUI's docs: a grey tray with a label, holding a white card of code |

Props follow BoardUI's names, sizes, and defaults, such as Button's `xs`, `small`, and `medium`. Bica's additions are listed in each component's top comment, such as Button's 28px `compact`, `loading`, `round`, and `square` buttons with any icon.

## Where they differ from BoardUI

Each component's top comment lists its departures; these run through several.

- BoardUI's `ghost` button is tinted blue. Here that one is `soft`, as in the app, and `ghost` is the app's transparent button for toolbars and rows.
- BoardUI's "badge" is a number counter. `Badge` is BoardUI's chip, under the name the app uses.
- BoardUI has no alert, so `Alert` is its notification card lying flat in the page, and the toast floats the same card.
- Some colors and radii differ where WCAG AA or the radius lint rule blocks BoardUI's, as [design.md](design.md#where-bica-still-differs) lists.
- Icons are Lucide's, the set the user chose for Bica, where BoardUI draws Remix's. Every story with an icon accepts the difference in shape.
- Bica's additions sit beside BoardUI's options without changing them: `Progress` takes a `tone` (grey, warn, danger) for a limit, and `badgeClass()` gives a link the look of a `Badge`.
- UI SDK adds states BoardUI lacks: a busy button, a loading toast, and bottom sheets on the phone. Their stories stand apart from the `States` story that pairs with BoardUI.

## What UI SDK adds

- A `Button` whose `onClick` returns a Promise stays busy until it settles, for screen readers too, and ignores presses meanwhile. `loading` does the same for an action the app tracks itself.
- `Dialog` and `Popover` open as bottom sheets on a small touch screen, and a `Drawer` swipes closed.
- Toasts pause while hovered or focused, swipe away, and F6 reaches them.

## Shared looks

A UI SDK part that renders its own button or field, such as a popover's trigger, a dialog's close, or an input's clear, takes the look from the component that owns it instead of wrapping that component:

- `buttonClass()` and `buttonLabelClass()` from `src/button/Button.tsx`, for triggers and Close parts that look like a button.
- `closeButtonClass()` and `CloseGlyph` from `src/close-button/CloseButton.tsx`, for the round x, in the same size.
- `fieldFrame` and `fieldText` from `src/input/Input.tsx`, for the filled frame and the text of anything you type in.
- `STATUS` and `NOTIFICATION` from `src/alert/Alert.tsx`, for the notification card and its status icon, which toasts use too.
- `SpinnerGlyph` from `src/spinner/Spinner.tsx`, for a spinner inside a control that carries the busy state itself.

## Putting them together

- A form control goes inside a `Field`, with a `FieldLabel`, and a `FieldDescription` or `FieldError` under it, so the label and messages reach the control.
- `Dialog` and `Drawer` have a header, a body, and a footer part, and `Card` a header and a footer. The title and close button go in the header, and the actions in the footer.
- Mount one `Toaster` near the root, then call `toast()` from anywhere.

## Bica's own pieces

Some components have no BoardUI twin: Bica built them, and the app uses them where BoardUI has nothing that fits. They follow BoardUI's tokens and surfaces, and have behavior tests, but no parity suite.

- `MenuPopover` is the app's menu: a white card on a grey tray, anchored with CSS anchor positioning to whatever element names it, which can be a group of buttons such as a split button, on the native `popover` attribute. Its search field drives the list as a combobox through `createActiveOption`. The kit's `Popover` is UI SDK's and anchors to its own trigger, so menus anchored to a group stay on `MenuPopover`.
- `OptionList` and `optionClass` are its rows, with a hover fill that glides from row to row.
- `CheckMark` is the box or dot of a checkbox or radio row in a menu or a question card, drawn as BoardUI's Checkbox and Radio.
- `reducedMotion()` (`src/motion/motion.tsx`) tells JS animations whether to run: `data-motion` on `<html>` wins over the system setting, as the `motion-safe` and `motion-reduce` variants do.
- `Empty` and `Failed` fill a page or a panel with nothing to show, or a load that failed with a way to try again. `Empty tray` sits on the grey tray, in place of a list with nothing in it.
- `PageHeader` and `PageBody` are a page's title row and its centred column.
- `Strip` is a one-line notice above the composer, `Summary` the row of a `<details>`, and `Chevron` its arrow.
- `InlineInput` edits a name in place, `RollingNumber` ticks a number to its new value, `Breakdown` is a stacked meter with its legend, and `ThinkingLoader` is the pill that shows a model thinking.
- `Resizer` drags a column's edge, and `createDropZone` takes files dropped on an area.
- The motion helpers are `createFlip` (rows glide to their new place, `src/motion/flip.tsx`) and `arrive` (`src/motion/arrive.tsx`), and `src/scroll/stick-to-bottom.tsx` keeps a growing list at its end on a spring.
- `Spinner` keeps BoardUI's API and role, but draws Bica's eight rays in place of BoardUI's arc, a documented departure.
- `Toaster` and `toast` are Bica's: up to three stack at the top centre, the ones behind peek out and fan open on hover, focus, or a tap, swipe away, update in place by id, and `toast.promise` turns a spinner into a check or a cross. Each card is BoardUI's notification, with its status circle, title, grey line, a small action, and a round close button. UI SDK's toast and BoardUI's corner column with a countdown are not used.
- `ContextMenu` with `contextMenu()` and `MenuButton` opens a menu on right click, the menu key, or a long press, in BoardUI's popover panel. Mount one `ContextMenu` near the root.
- `copyText()` (`src/clipboard/clipboard.tsx`) copies and toasts, and `CopyButton` shows a drawn check instead.
- `confirmAction()` asks a yes or no question in a `Dialog` and resolves with the answer; mount one `Confirm` near the root. The native apps' web view answers `window.confirm()` with false at once, so this is the way to ask.
- `matches()` (`src/text/search.tsx`) is the word search the pickers use, and `src/time/time.tsx` holds the reactive clock: `tick`, `elapsed`, and `timeAgo`. `src/focus/focus.tsx` says whether the page has focus.
