# Testing

Bica's tests check the promises the app makes, from the outside, so they keep passing while the code behind them changes. `bun run test` runs them with Bun's test runner, each file in its own process.

## What gets a test

A test guards a behavior that would hurt if it quietly broke: a prompt gets its reply, Stop hands the queue back, a resent request acts once, a crash loses no run, another website can't open the socket, a terminal outlives a Bica restart. Each test is named for that behavior in plain words.

Helpers, components, data shapes, and code that is easy to see working in the app get no test. Fewer tests that guard something real beat many that restate the code.

- Test through the socket, as the browser does. Assert on what a user would see, such as text in the transcript or a file in the Changes tab, not on where it sits in the data.
- Fake only the model, and PostHog for the telemetry tests. The server, SQLite, git, the disk, and the shells are real, in a scratch folder.
- Telemetry is off in tests unless `startBica({ env })` points it at the fake in `testing/posthog.ts`.
- Tests start Bica with no Rex unless `startBica({ rex: true })`. Terminal tests use the running Rex app, in Rex sessions labelled with their scratch folders, which they destroy at the end. They skip when Rex isn't running.
- One test per behavior. A new case is a new input to that test, not a copy.
- Expected values come from the behavior, never computed the way the code computes them.
- Wait for a state, never for a fixed time. Each `until` names the condition it waits for.
- A new test has to fail once. Break the behavior on purpose, see it go red, and put the code back.

A narrower test is fine where a module meets a library and is easy to get wrong, such as fitting images for the model.

## Where tests live

A test sits next to the code it guards, as `name.test.ts`, such as session behaviors in `packages/server/src/sessions`. A behavior that crosses areas goes next to where it starts.

`packages/server/src/testing/bica.ts` starts a real Bica on a free port with a fake model, and opens tabs on it. A tab sends requests and watches topics as the browser does. `reply` queues the model's next replies, and `hold` keeps it working until the test releases it. Each test file starts its own server.

The component library is the exception: its tests run in headless Chromium through Vitest's browser mode, since popups, focus, and screenshots need a real browser. `packages/ui` has behavior tests beside each component. `packages/ui-lab` checks every story for errors and axe failures, against its committed screenshot, and against BoardUI's real component. `bun run test:ui` runs both; `bun run checks` leaves them out, since they need Chromium and are slow. See [packages/ui-lab/AGENTS.md](../packages/ui-lab/AGENTS.md).

## Sources

- Kent Beck's [Test Desiderata](https://testdesiderata.com/): tests should be sensitive to behavior and insensitive to structure.
- Kent C. Dodds, [Write tests. Not too many. Mostly integration.](https://kentcdodds.com/blog/write-tests) and [Testing implementation details](https://kentcdodds.com/blog/testing-implementation-details).
- Matt Pocock's [tdd skill](https://github.com/mattpocock/skills/blob/main/skills/engineering/tdd/SKILL.md): test at agreed seams, and avoid implementation-coupled and tautological tests.
- [Preventing LLM unit test spam](https://blog.larah.me/test-slop/): test at the edges, and avoid mocks.
- [How many tests is too many?](https://specstory.com/learning/test-quality/test-bloat): one test per behavior, add inputs instead of copies.
