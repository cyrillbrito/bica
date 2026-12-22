# Schedules

A schedule is a saved prompt that fires later, once or on a repeat: "remind me Friday to pay rent", "every weekday at 8, check my inbox". Reminders and routines are the same thing, told apart only by where the prompt goes when it fires.

## Making one

- Ask any session, bot, or call. The agent makes it with the `schedule` tool ([tools.md](./tools.md)), says when it fires, and picks a time of day if you gave none.
- Schedule…, under the home composer's send button, picks once at a date and time, or a repeat: weekdays, every day, every week, or a cron expression. Each run starts a new session in the project, workspace, and model picked in the composer.

Times are the dev machine's local time. A repeat can't fire more often than every few minutes.

## Where it goes

- Back into the session that made it, as a note from Bica after the current run ends. That's a reminder: the agent says it, out loud on a call. An archived session comes back to the list first, and a bot's schedule follows it to its next session.
- A new session each run, as `session_start` would make it. A schedule a session made leads its runs as child sessions ([orchestration.md](./orchestration.md)); one from the composer starts sessions that are yours. The run is told nobody watches: work until done or blocked, take the choice easiest to undo, and end with a short report. A run that replies exactly "Nothing new" is archived and its parent hears nothing, unless more work is queued in it.

A fired prompt is not your yes: connected app calls still wait on an approval card ([connectors.md](./connectors.md#approvals)).

## The Schedules page

Schedules, in the sidebar once you have one and under Go to in ⌘K, lists every schedule, soonest first: the prompt, when it fires next, where it goes, and Delete. A one-off leaves the list once it fired. There is no pause or edit: delete it and ask again.

## When Bica is off or asleep

Bica wakes for the soonest schedule, with no browser tab needed. A schedule due while Bica was off or asleep fires once when it's back, and its prompt says when it was due. A repeat missed several times fires once.

A sleeping machine runs nothing. Keep it awake while plugged in, or run the server on a machine that stays on ([running.md](./running.md)). For a reminder that must reach you anyway, ask the agent to also add a calendar event.

Schedules are kept in `schedules.json` in the data folder.

## Sources

- Claude Code's [scheduled tasks](https://code.claude.com/docs/en/routines), formerly routines: one-off and recurring in one concept, and a fired prompt that "can't act as approval or consent". Its [in-session schedules](https://code.claude.com/docs/en/scheduled-tasks) fire between turns.
- ChatGPT and Codex [scheduled tasks](https://learn.chatgpt.com/docs/automations): a task returns to the chat that made it or starts a new chat each run, and runs with nothing to report are archived.
- Grok Bot's routines, a labelled "standing order firing on schedule", and the silent replies of Hermes and NanoClaw ([bots exploration](./explorations/bots.md#coming-to-you)).
- [Bun's cron](https://bun.com/docs/runtime/cron): local time, `Bun.cron.parse` for the next fire, and in-process timers that stop with the process.
