# Schedules

A schedule is a saved prompt that fires later, once or on a repeat: "remind me Friday to pay rent", or "every weekday at 8, check my inbox".

## Making one

- Ask any session, bot, or voice call. The agent says when it will fire, and picks a time of day if you gave none.
- Schedule…, under the home composer's send button, starts a new session later or on a repeat, in the project and with the model picked there.

Times are the dev machine's local time.

## What happens when it fires

A schedule an agent made does one of two things:

- By default it comes back to that session as a note, with the conversation around it. That suits a reminder: the agent tells you, out loud if you're on a call. An archived session comes back first, and a bot's schedule follows it to its newest session.
- Or each run starts a new child session, which reports to the session that made the schedule. That suits a routine.

One you made from the composer always starts a new session, which is yours.

A session started by a schedule is told that nobody watches: it works until it's done or blocked, takes the choice that is easiest to undo, and ends with a short report. If it replies exactly "Nothing new", it is archived without telling anyone, and its worktree goes too when nothing would be lost.

A fired prompt doesn't count as your yes. Calls that change something in a connected app still wait for your [approval](./connectors.md#approvals).

## The Schedules page

It lists every schedule, soonest first. It shows in the sidebar once you have one, and ⌘K always reaches it. There is no pause or edit: delete the schedule and ask again.

## When Bica is off or asleep

A schedule needs no open browser, but a sleeping machine runs nothing. One that came due meanwhile fires once when Bica is back, and its prompt says when it was due. Keep the machine awake, or run the server on one that stays on ([running.md](./running.md)). For a reminder that must reach you anyway, ask the agent to add a calendar event too.

## Sources

- Claude Code's [scheduled tasks](https://code.claude.com/docs/en/routines): one-off and recurring in one concept, and a fired prompt that doesn't count as approval.
- ChatGPT's [scheduled tasks](https://learn.chatgpt.com/docs/automations): a task returns to its chat or starts a new one, and runs with nothing to report are archived.
