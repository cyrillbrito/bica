# Writing

How to write docs, comments, and commit messages in this repo.

A doc should be a pleasure for a person to read. It covers the high-level topics, and the code holds the technical details. When a doc has drifted, don't be afraid to rearrange it, merge it, or delete it.

## Everywhere

- Make the point first. The first sentence says what the thing is or what happened.
- Use plain words and full sentences, one idea per sentence. Short is good, cryptic isn't.
- Say it once. If two places explain the same thing, keep the better home and link to it.
- Prefer a few flat bullets to nested ones, without bold labels. Number only steps a reader follows by hand.

## Docs

`docs/` is the manual of what exists today, for someone who has never read the code. Each doc covers one area: what it is, what you see, how the parts fit, and the decisions a newcomer couldn't guess. It takes a minute or two to read, in the order someone would ask about it.

- Leave out what the code says better: function names, stored fields, exact limits and delays, edge cases. Say what a value does ("a long paste folds") and let the code hold the number. Keep numbers that are facts outside the code, such as a price or a measured result.
- A surprising choice in the code gets a short comment there. A surprising choice in the product gets a sentence in its doc. There are no separate decision records.
- Describe the present. Plans live in [TODO.md](../TODO.md), and history in git.
- A speedup, a fix, or a refactor the user never sees changes no doc.
- Draw a diagram only when it shows what the text can't.
- A feature borrowed from other apps or studies ends with its sources: the ones that shaped it, and what each gave.
- Link related docs where a reader needs them, and add new docs to the list in `AGENTS.md`.
- Write tables unpadded: `| a | b |` and `| --- | --- |`.

`AGENTS.md` is loaded into every agent session, so each word there costs money and attention. It holds only what every task needs.

`docs/explorations/` holds research on what isn't built, and can be longer. Write one only when asked, and link it from its item in `TODO.md`. Once the idea is built, its doc takes over and the exploration is deleted.

## Comments

Comments are rare and say why, never what. Write one when the code alone would mislead: a workaround, a library or platform constraint, a choice that looks wrong but isn't, or a link to the doc behind a feature.

## Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org/): a type such as `feat:`, `fix:`, `chore:`, `docs:`, or `refactor:`, then one short lowercase summary of what the commit does for the user, not which files changed. For example, `feat: drag sessions between projects`.
