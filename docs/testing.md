# Testing

Bica's tests check the promises the app makes, from the outside, so they keep passing while the code behind them changes.

## The map

Each kind of test covers one layer, and most sit at the server's socket.

```mermaid
flowchart TD
  app["The app in packages/client<br/>random clicks, checked against rules"]
  ui["Components in packages/ui<br/>behavior, stories, visual, and parity tests"]
  socket["The socket<br/>server tests, with a fake model"]
  parts["Single functions in the server<br/>a few unit tests"]
  native["The Mac and iPhone shell<br/>Rust unit tests"]
  native --> app
  app --> ui
  app --> socket
  socket --> parts
```

| Kind | Question it answers | Where | Run it with |
| --- | --- | --- | --- |
| Server | Does Bica keep its promises to a browser on the socket? | `packages/server/src/**/*.test.ts` | `bun run test` |
| Unit | Is this one function or module right, where a mistake is easy and hard to see? | beside the server tests, such as `models/same-model.test.ts`, and in `packages/client/test` | `bun run test` |
| Toolchain | Is there still one linter, one formatter, and one pinned Bun? | `lint/toolchain.test.ts` | `bun run test` |
| Component | Does a component work with the keyboard, the mouse, and a screen reader? | `packages/ui/src/<name>/<Name>.test.tsx` | `bun run test:ui` |
| Stories | Does every story draw without errors and pass the accessibility rules? | `packages/ui-lab/tests/stories.test.tsx` | `bun run test:ui` |
| Visual | Does a story without a BoardUI twin look like its saved screenshot? | `packages/ui-lab/tests/visual.test.tsx` | `bun run test:ui` |
| Parity | Does a story with a BoardUI twin match it? | `packages/ui-lab/tests/parity.test.ts` | `bun run test:ui` |
| Random | Do the app's promises hold whatever you click? | `packages/bombadil/src/spec/rules.ts` | `bun run test:bombadil` |
| Native | Does the shell open the right links and accept the right servers? | `packages/native/src-tauri/src/lib.rs` | `bun run --cwd packages/native test` |

`bun run checks` includes only what `bun run test` runs, and the release workflow runs `checks`. The other kinds run only when someone starts them, so run them after changing what they cover.

Only random testing covers the app in `packages/client` as a whole, and it knows only the promises it has rules for. After a change there, still [look at it in a browser](UI.md#checking-the-ui).

### Where a new test goes

- A promise the server makes, such as "a resent prompt runs once": a server test, beside the feature's code.
- One function with many tricky inputs and no need for a server: a unit test, beside it. The client's sit in `packages/client/test`, since they run in Bun and the app doesn't.
- How a shared component reacts to keys, focus, or a click: a component test. How it looks: a story, which the lab's suites pick up.
- Something that must hold on every page, whatever you did before, such as "a sent prompt shows once": a rule in `packages/bombadil`.
- Which links the native shell opens, or which servers it accepts: a Rust test.

### Before the first run

A new clone needs a few things once:

- The component and lab suites need Playwright's browser, again after each Playwright update: `cd packages/ui && bunx playwright install chromium-headless-shell`.
- Parity needs BoardUI's sources: `bun run --cwd packages/ui-lab reference`.
- Random testing needs Docker.
- The native tests need Rust, as [native.md](native.md) describes.

## What gets a test

A test guards a behavior that would hurt if it quietly broke: a prompt gets its reply, a resent request acts once, a crash loses no run, another website can't open the socket. It is named for that behavior in plain words.

Helpers, components, and code that is easy to see working get no test. A few tests that guard something real beat many that restate the code. A narrower test is fine where a module meets a library and is easy to get wrong, such as fitting images for the model.

## Writing one

- Test the server through the socket, as the browser does. Check what a user would see, such as text in the transcript, not where it sits in the data.
- Fake only the model, and PostHog in the telemetry tests. The server, SQLite, git, and the shells are real, in a scratch folder.
- Write one test per behavior. A new case is a new input to that test, not a copy.
- Expected values come from the behavior, never computed the way the code does.
- Wait for a state, never for a fixed time.
- See it fail once. Break the behavior on purpose, watch the test go red, and put the code back.

A test sits next to the code it guards, as `name.test.ts`. `packages/server/src/testing/bica.ts` starts a real Bica on a free port with a fake model, and opens tabs on it. A test queues the model's replies with `reply`, and keeps it working with `hold`.

Telemetry is off in tests, and there is no Rex. The terminal tests start a Rex server of their own, never the one you use, and skip where Rex isn't installed.

## The component library

Component and lab tests run in headless Chromium, since popups, focus, and screenshots need a real browser. They stay out of `bun run checks` because they are slow. [The lab's AGENTS.md](../packages/ui-lab/AGENTS.md) explains its three suites, and [the kit's](../packages/ui/AGENTS.md) how to test a component.

## Random testing

`packages/bombadil` uses [Bombadil](https://antithesishq.github.io/bombadil/) to click and type at random in the real client, and checks rules after every action. It runs in a container on made-up sessions, never on yours. A fake model answers by default, and Claude can answer instead, for replies and tool calls no one thought to write.

The rules follow what a user counts on: a prompt shows within a second and gets a reply, the composer takes typing, a file link opens its file, every tool call and every changed file shows, and no column squeezes the page. `rules.ts` has them all.

Runs differ, so a clean one proves little, and a broken rule comes with a screenshot and a trace. Each rule has a planted bug, and `bun run test:bombadil:bugs` checks that the rule catches it. [Its AGENTS.md](../packages/bombadil/AGENTS.md) explains how to add a rule and how to use Claude.

## Sources

- Kent Beck's [Test Desiderata](https://testdesiderata.com/): sensitive to behavior, insensitive to structure.
- Kent C. Dodds, [Write tests. Not too many. Mostly integration.](https://kentcdodds.com/blog/write-tests)
- [Preventing LLM unit test spam](https://blog.larah.me/test-slop/) and [How many tests is too many?](https://specstory.com/learning/test-quality/test-bloat): test at the edges, and add inputs instead of copies.
