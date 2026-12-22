# Testing

Bica's tests check the promises the app makes, from the outside, so they keep passing while the code behind them changes. `bun run test` runs them all.

## What gets a test

A test guards a behavior that would hurt if it quietly broke: a prompt gets its reply, a resent request acts once, a crash loses no run, another website can't open the socket. It is named for that behavior in plain words.

Helpers, components, and code that is easy to see working get no test. A few tests that guard something real beat many that restate the code. A narrower test is fine where a module meets a library and is easy to get wrong, such as fitting images for the model.

## Writing one

- Test through the socket, as the browser does. Check what a user would see, such as text in the transcript, not where it sits in the data.
- Fake only the model, and PostHog in the telemetry tests. The server, SQLite, git, and the shells are real, in a scratch folder.
- Write one test per behavior. A new case is a new input to that test, not a copy.
- Expected values come from the behavior, never computed the way the code does.
- Wait for a state, never for a fixed time.
- See it fail once. Break the behavior on purpose, watch the test go red, and put the code back.

A test sits next to the code it guards, as `name.test.ts`. `packages/server/src/testing/bica.ts` starts a real Bica on a free port with a fake model, and opens tabs on it. A test queues the model's replies with `reply`, and keeps it working with `hold`.

Telemetry is off in tests, and there is no Rex. The terminal tests start a Rex server of their own, never the one you use, and skip where Rex isn't installed.

## The component library

`packages/ui` and `packages/ui-lab` are tested in headless Chromium, since popups, focus, and screenshots need a real browser. `bun run test:ui` runs both, and `bun run checks` leaves them out because they are slow. [The lab's AGENTS.md](../packages/ui-lab/AGENTS.md) explains the suites.

## Sources

- Kent Beck's [Test Desiderata](https://testdesiderata.com/): sensitive to behavior, insensitive to structure.
- Kent C. Dodds, [Write tests. Not too many. Mostly integration.](https://kentcdodds.com/blog/write-tests)
- [Preventing LLM unit test spam](https://blog.larah.me/test-slop/) and [How many tests is too many?](https://specstory.com/learning/test-quality/test-bloat): test at the edges, and add inputs instead of copies.
