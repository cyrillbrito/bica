# Context usage

The context is everything the model reads on a request. As it fills up, a session gets slower, pricier, and more forgetful. Bica shows how full it is, what it cost, and when it's a good moment to shrink it.

## What you see

The context chip, under the composer, shows how full the window is. It turns yellow and then red as the session grows. It also counts down the last minutes of the prompt cache, and shows a snowflake once it has expired. Its menu has Compact, Prune, and the details: what fills the window, the biggest items, and the spend per model. Spend is at API prices, even on a subscription.

A line above the composer speaks up only when something is worth doing, such as pruning a big session whose cache has expired. × hides it until things change.

## The prompt cache

A provider keeps a copy of the conversation for a while, and rereading it costs about a tenth of sending it fresh. Once it expires, the next prompt pays full price for everything.

Anthropic keeps a cache for 5 minutes, or for an hour if you pay more to write it. Bica asks for the hour, as Claude Code does on a subscription. Replaying past sessions showed it cost about 15% less, and Settings → Models switches it off. Bica only shows a countdown for Anthropic's models, whose cache lifetime is known.

## Two ways to shrink a session

- Pruning clears old tool output and images from what the model reads. It calls no model and takes a moment. Prompts, replies, and the latest steps stay whole. It frees about three quarters of an old session.
- Compaction replaces the older part of the conversation with a summary, written by the model. You can say what to keep. Pi Durable also does it on its own when the window is nearly full.

The transcript keeps everything either way, and marks the spot with a line. Its fork button starts a new session from the context as it is after that.

The cache decides which one fits. Pruning breaks the cache, so it is best once the cache has expired anyway. Compacting has to reread the whole session first, so it is best while the cache is warm. [Housekeeping](./bots.md#housekeeping) does both on its own for bots. The rules they all share are in `packages/shared/src/context-usage.ts`.

## Sources

- [tool-output-pruning-lab](https://github.com/Dymyt-ry/tool-output-pruning-lab): on about 1,000 real tool calls, nothing beat keeping the start and end of each output.
- OpenCode's prune, and Claude Code's `/context` and [prompt caching docs](https://code.claude.com/docs/en/prompt-caching).
- affectUI's [Context Window](https://www.affectui.com/components/context-window), for the details.
- [`pi-context-usage`](https://pi.dev/packages/pi-context-usage), for how the parts are counted.
