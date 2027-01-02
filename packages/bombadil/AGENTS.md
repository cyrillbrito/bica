# @bica/bombadil

[Bombadil](https://antithesishq.github.io/bombadil/) clicks and types at random in the real client, and checks our rules after every action. It finds what no one thought to test. Everything runs in a container with no network, on a Bica with made-up sessions, never on yours. A fake model answers, or Claude if you ask for it.

## Commands

Run these from the root. They need Docker, and the first run takes minutes to build the image.

- `bun run test:bombadil` explores for a minute and checks every rule. `--time 10m` explores longer, and `--rule <name>` checks one rule.
- `bun run test:bombadil:bugs` plants each rule's bug in Bica, and fails if a rule misses its bug. `--rule <name>` tries one.
- `bun run --cwd packages/bombadil inspect <trace>` steps through a run in the browser: every action, with its screenshot and what each cell held.

A run prints the rules that broke, how often each action ran, and the pages it saw. Its trace, logs, and screenshots go to `out/`, which git ignores. Delete old runs by hand: ten minutes take a few hundred MB. It exits with 2 when a rule broke, and with 1 when the run can't be trusted.

## Layout

- `src/spec/`: what Bombadil loads.
  - `page.ts`: what a rule can see of the page, as cells.
  - `actions.ts`: what it does, and when it holds still to watch.
  - `rules.ts`: the promises. Each export is a rule.
  - `bugs.ts`: one planted bug per rule, with the same name.
  - `links.ts`: the file links in the fake replies, and what each has to open.
  - `known.ts`: errors we know and haven't fixed.
- `src/fixtures.ts`: the projects and sessions a run starts with.
- `src/model.ts`: the fake model, and the cap on model calls.
- `src/gateway.ts`: the only way to Claude, and where its sign-in stays.
- `src/server.ts`: the Bica under test. Two routes of its own tell an action what git says, and sign out of the provider for ten seconds.
- `src/run.ts` starts containers and prints, and `src/inside.ts` is what runs in one.

`src/` is mounted into the container, so a changed rule needs no new image. The image holds your working copy of the client and server, and is rebuilt when they change.

## Adding a rule

1. Say the promise in one sentence, and what on the page would show it broken.
2. If no cell in `page.ts` shows that, add one. It runs inside the browser, so it can't use anything from outside its own function, and returns plain data.
3. Add the rule to `rules.ts`. `always` is for what must hold in every state, and `eventually(…).within(8, 'seconds')` for what must follow.
4. If random clicks would rarely get there, add a custom action to `actions.ts` and give it a weight in `roam`. When the action itself must lead to something, such as a clicked link that opens a file, let it wait with `expectSoon`, at most four seconds, and let the rule ask `wentWell('<action>')`.
5. Add a bug with the rule's name to `bugs.ts`: a small edit to Bica's source that breaks the promise. The type check fails without one.
6. Run `bun run test:bombadil:bugs --rule <name>`, and look at the screenshot it prints. It must show the bug, not something else. If Bica has a bug of its own that breaks the rule too, give the planted one a `says`, so only it counts.
7. Run `bun run test:bombadil --rule <name> --time 5m`. If it breaks, look at the trace before you touch the rule: it may have found a real bug.

### An example

The promise: no screen shows a value that went wrong, such as "undefined". In `page.ts`, a cell finds such words:

```ts
/** Words that only a mistake puts on the page. */
export const mistakes = extract(
  (s) =>
    (s.document.body?.innerText ?? '').match(
      /\b(undefined|NaN|Invalid Date)\b|\[object Object\]/g,
    ) ?? [],
);
```

In `rules.ts`, the rule:

```ts
export const neverShowsMistakes = always(() => mistakes.current.length === 0);
```

In `bugs.ts`, a bug that breaks it:

```ts
neverShowsMistakes: {
  does: 'The time under a prompt says Invalid Date',
  file: 'packages/client/src/sessions/MessageRow.tsx',
  find: '{clockTime(user().timestamp)}',
  replace: '{clockTime(NaN)}',
},
```

## What to watch out for

- A rule that can't fail looks like a pass. In the first trial `sendPrompt` never ran, because its check for an open dialog matched a closed menu, and every rule about prompts passed. So a run fails if a custom action never ran, and every rule has a bug.
- A rule can only see the page. To compare it with the truth, have the fake model say it, as its "Ran: …" line names the tool calls it made, or have a route in `server.ts` tell an action, as `compareChanges` asks git. Never ask Bica's own code.
- Random clicks leave the page before a deadline, and the broken promise goes unseen. An action with `expectSoon` can't be left, and it measures the time in the page. A deadline in a rule is coarser: it only sees the moments between actions. So after `sendPrompt` the spec only waits and watches, until the prompt shows and its run ends. Keep a deadline within `runSeconds()`. A rule that starts from another action, or gives the page a few seconds to mend, needs `watching` in `actions.ts` to cover it.
- Watching alone would never stop, leave, or interrupt a working agent. So about half the prompts go out with `sendAndRoam`, which goes on clicking, and queues a prompt while a run is going. Rules about how a run ends leave those out.
- A cell that reads a hidden element lies. Menus and dialogs stay in the page while closed, so use `checkVisibility()`.
- A panel that slides away is still visible for a moment, and a frame has its own `Document`, so `instanceof Document` is false for it. Both made rules cry wolf.
- A page that is still loading lies too. Before the transcript is there, a working session looks idle, so check `loaded` first.
- When a run says the page froze, the last action it prints is what did it. The clicks may have added `/` as a project, and Changes then lists every file in the container.
- Put a known error in `known.ts` with a pattern that fits only it. Each run still counts it, and any other error breaks the rule.
- A run is different each time, so one clean minute proves little. Bombadil can replay a trace with `--reproduce` and shorten one with `shrink`, but neither worked when tried on Bica. Work from the trace instead.

## Using Claude

The fake model writes only what we thought of. Claude brings real file names, odd Markdown, and long chains of tool calls, and it reacts to what the clicks do. It is slower, so a run clicks less.

1. Once, run `bun run test:bombadil --sign-in`, open the page it prints, and paste the code. This sign-in is apart from your Bica's, and stays in a Docker volume. `docker volume rm bica-bombadil-sign-in` removes it.
2. Run `bun run test:bombadil --model anthropic/claude-haiku-5-5 --time 10m`. It uses your plan's limits, so it stops asking Claude after 300 calls, and every later one fails. `--max-calls` changes that.

The container with the clicks still has no network, and never holds the sign-in. Its calls go through a socket to a second container, which adds the sign-in and lets through only messages to the model you named. The sessions a run starts with still use the fake model, at no cost.

Each answer is saved in the run's `answers/`, with the time of each piece and how much of the plan is used. When Claude shows a shape that broke something, add it to the fake model, so every run tries it.
