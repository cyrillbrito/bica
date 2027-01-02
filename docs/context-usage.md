# Context usage

The context is everything the model reads on a request. As it fills up, a session gets slower, pricier, and more forgetful. Bica shows how full it is and what the session cost, and shrinks it when you ask.

## What you see

The context chip, under the composer, shows the tokens in use and a ring for how much of the window they fill. It turns yellow at 70% and red at 90%, and shows a snowflake once the prompt cache has expired. Its menu has the share of the window, the session's cost, Compact, and Prune. The cost is at API prices, even on a subscription, and leaves out child sessions.

A line above the composer offers Prune once the cache has expired and there is enough to clear. × hides it until the next time the cache expires.

## The prompt cache

A provider keeps a copy of the conversation for a while, and rereading it costs about a tenth of sending it fresh. Once it expires, the next prompt pays full price for everything.

Anthropic keeps a cache for 5 minutes, or for an hour if you pay more to write it. Bica asks for the hour, as Claude Code does on a subscription. Replaying past sessions showed it cost about 15% less, and Settings → Models switches it off. The snowflake and the offer to prune only show for Anthropic's models, whose cache lifetime is known.

## Two ways to shrink a session

- Pruning clears old tool output and images from what the model reads. It calls no model and takes a moment. Prompts, replies, and the latest steps stay whole. It frees about three quarters of an old session.
- Compaction replaces the older part of the conversation with a summary, written by the model. Pi Durable also does it on its own when the window is nearly full.

The transcript keeps everything either way, and marks the spot with a line. Its fork button starts a new session from the context as it is after that.

Prune is off while there isn't enough old tool output to be worth it, and its menu item says so. The latest steps never count, since a follow-up is usually about them.

The cache decides which one fits. Pruning breaks the cache, so it is best once the cache has expired anyway. Compacting has to reread the whole session first, so it is best while the cache is warm. [Housekeeping](./bots.md#housekeeping) does both on its own for bots. The rules they all share are in `packages/shared/src/context-usage.ts`.

## Sources

- [tool-output-pruning-lab](https://github.com/Dymyt-ry/tool-output-pruning-lab): on about 1,000 real tool calls, nothing beat keeping the start and end of each output.
- OpenCode's prune, and Claude Code's [prompt caching docs](https://code.claude.com/docs/en/prompt-caching).
