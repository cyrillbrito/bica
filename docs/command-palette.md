# Command palette

The command palette is one search box for going anywhere and doing anything in Bica. ⌘K (Ctrl+K) opens it from any page, even while typing in the composer or a terminal. On the phone, the search button at the top of the sidebar opens it full screen.

## What it lists

Opened empty, it answers "what needs me?" first:

- Needs you: sessions waiting for you, then unread, then failed, newest first in each ([sessions.md](./sessions.md#status)).
- Recent: the other sessions, by last activity.
- This session: the open session's actions, like Rename, Fork, Stop, and Archive.
- Go to: Schedules, Artifacts, Dreams, and Settings.
- Bots: one entry per [bot](./bots.md) that opens its session, and New bot. A bot's session adds Edit bot under This bot.
- Actions: everything else Bica can do from anywhere.

Typing searches sessions (archived ones last), workspaces, terminals, and actions together, best match first. Search forgives typos, so "nwe sess" finds New session, and actions have extra words, so "chat" finds it too. Files aren't listed, since there are too many.

An action ending in "…" opens a second page, like New session in…, Go to workspace…, Theme…, and Rename. New session in… is the way to start in any existing workspace, a bot's included. The page's name shows as a chip before the search box. Backspace in an empty box, Esc, or a click on the chip goes back.

## Shortcuts

Every row shows its shortcut, so the palette teaches them. Only actions you take many times a day get one, and each uses a modifier, since the composer usually has focus. ⌘/ lists them all.

- ⌘K opens the palette.
- ⇧⌘O starts a session in this page's workspace. The browser keeps ⌘N for new windows.
- ⌥⇧↓ opens the next session that needs you. It skips the open one, so pressing again moves on.
- ⌃` opens a terminal in this page's workspace.
- ⌘B and ⌥⌘B show or hide the sessions and files columns.

In the Mac app, ⌘N (New Window) and ⇧⌘S (Switch Server…) belong to its File menu ([native.md](./native.md#mac)).

The palette lives in `packages/client/src/app/palette/`, and `pages.tsx` lists what it offers, shortcuts included.

## Sources

- [Superhuman, How to build a remarkable command palette](https://blog.superhuman.com/how-to-build-a-remarkable-command-palette/): one shortcut for everything, typo-tolerant search with extra words per command, and a shortcut shown on every row.
- [Linear's command menu](https://linear.app/now/invisible-details): actions for what you're looking at, and lists that open from an action, like Open project.
- [Raycast's search bar](https://manual.raycast.com/search-bar): recent and frequent items first when the box is empty, and Esc to step back.
