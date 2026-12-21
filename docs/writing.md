# Writing

How to write docs, comments, and commit messages in this repo. The code is readable, so prose only adds what the code can't say.

## Everywhere

- Point first. The first sentence says what the thing is or what happened.
- Plain words and full sentences, one idea per sentence.
- Flat lists without bold labels. No nested bullets. Prefer bullets to numbered lists, which go stale on every insert; number only steps a reader follows by hand.
- Cut anything a reader gets faster from the code: names of functions, constants, file walkthroughs.
- Say it once. If two places explain the same thing, keep the better home and link to it.

## Docs

`docs/` is the user manual of what exists today, for someone who has never read the code. Each doc covers one feature or area: what it is for, what you see, how the parts fit, and the one or two reasons that shape it. It reads in a minute or two, with a diagram where it helps.

- Describe the present. No history, no plans, no "not yet" lists. Plans live in [TODO.md](../TODO.md), and history in git.
- There are no decision records. A reason that still matters is a sentence in the feature's doc.
- A speedup, a fix, or a mechanism the user never sees stays in the code. A doc changes when what the feature does, or how its parts fit, changes.
- Leave out values that live in code and get tuned: thresholds, delays, limits, counts, default models. Say what the value does ("a long paste folds") and let the code hold the number. Keep numbers that are facts outside the code, such as a provider's price, a measured result, or a design token in `UI.md`.
- Link one or two main files at most. Don't walk through code.
- A feature borrowed from other apps or studies ends with its sources.
- Add new docs to the index in `AGENTS.md`, with when to read them.
- Link related docs where a reader needs them, so the docs form one graph.
- Write tables unpadded: `| a | b |` and `| --- | --- |`. Aligned columns spend tokens on spaces. Oxfmt's Markdown settings keep tables compact.

`docs/explorations/` holds research, brainstorms, comparisons, and prototypes for what isn't built. It can be longer and open-ended, and gets a line in the `AGENTS.md` index. Write one only when asked; a question gets its answer in the reply. When the idea gets built, its doc in `docs/` describes it and links the sources, and the exploration is deleted.

## Comments

Comments are rare and say why, never what. Write one when the code alone would mislead: a workaround, a library or platform constraint, a choice that looks wrong but isn't, or a link to the doc behind a feature. A comment that repeats the code goes.

## Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org/): a type such as `feat:`, `fix:`, `chore:`, `docs:`, or `refactor:`, then one short lowercase summary of what the commit does for the user, not which files changed. For example, `feat: drag sessions between projects`.
