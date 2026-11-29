# Bots: what's next

[Bots](../bots.md) exist, with [connected apps](../connectors.md) and [schedules](../schedules.md). This doc collects what six other bot products do that Bica's bots still don't: wake on events, reach the phone, limit connected apps more finely, and keep better memory.

## The products

| Product | Maker | Runs on |
| --- | --- | --- |
| Grok Bot | Cursor, sold by SpaceXAI | One VM per user, shared by all their bots |
| Muse | Meta | One persistent VM per user |
| dots | OpenAI | A cloud computer per dot, or your own machines |
| OpenClaw | OpenClaw Foundation, MIT | Your machine or a VPS |
| Hermes Agent | Nous Research, MIT | Your machine, Docker, SSH, or Hermes Cloud |
| NanoClaw | NanoCo, MIT | One container per agent on your machine |

The hosted three bring managed connectors and phone apps. The open three bring readable files and a machine you own, which is where Bica sits.

## Coming to you

Bots lack this part most. Every product runs a recurring job apart from the main chat, and stays silent unless there is something to say.

- A routine fires on a schedule or an event, such as a new email, Slack message, or GitHub push. Hermes and NanoClaw run each job as a fresh session that reads the previous run's log.
- Silence is the default outcome. Grok Bot only reaches you through a send tool, Hermes and OpenClaw use a token like `NO_REPLY`, and NanoClaw never delivers a job's final output. Bica's "Nothing new" reply works the same way.
- A script can skip the model. In Hermes and NanoClaw, a script runs first and can print `{"wakeAgent": false}`, so most runs cost nothing. NanoClaw refuses a job without one that fires more than four times a day.
- Quiet hours are the default. Grok Bot schedules on weekday mornings unless told otherwise, and Muse sends at most two unasked messages a day, during waking hours.
- The main bot decides what reaches you. dots's background "Dreamers" report to the main dot, which chooses whether to tell the user.
- Jobs end and back off. Muse gives each job an owner, a stop condition, and a destination. NanoClaw pauses a job after eight failures in a row, and Grok Bot asks whether to keep routines running after days with nobody opening them.

OpenClaw first woke its agent in the main chat every 30 minutes, and one idle agent spent 196 million tokens in six days rereading its history. It moved to separate jobs with quiet hours, as above.

Bica's schedules only fire on time. Bica already uses Composio, whose [triggers](https://docs.composio.dev/docs/triggers) turn an event in a connected app into a payload: Gmail, Slack, Calendar, and Notion push at once, and Drive and Sheets are polled every two minutes. A trigger could fire a schedule's prompt as a new session, which replies "Nothing new" when the event doesn't matter. Delivery is the hard part. Composio posts to one public webhook URL, which a dev machine lacks without something like Tailscale Funnel, or streams to a running process with `subscribe()`, which its docs call fit only for prototyping. Busy sources would need a script gate, since every event starts a run.

The bots reach the phone through Telegram, WhatsApp, iMessage, or their own app. Bica has its own iPhone app, which could send its own notifications.

## Memory

[agent-memory.md](./agent-memory.md) holds the memory ideas: what the other bots do, and what Bica could build beyond its nightly [dreams](../dreams.md).

## Connected apps

Bica asks before writes and tells the agent never to send unasked ([connectors.md](../connectors.md)). What's missing:

- A deny list. Bica has Allow and Ask (Always approve and the approval card) but no Deny, as Muse has. OAuth scopes are coarse, so a Gmail connection that reads mail can usually delete it. Composio can [disable single tools](https://docs.composio.dev/docs/sessions/tool-access), so a per-app list in Settings could hide `GMAIL_DELETE_MESSAGE` from the agent entirely. Bica has one Composio session, so a deny covers every account of that app.
- Drafts from background work. Grok Bot lets a routine send only when its saved prompt names the message and recipient.
- Masked secrets. OpenClaw's `secrets` tool stores a value the user types and gives the model a reference to it.
- A throwaway reader for inbound mail. OpenClaw passes each email to a session with no tools, told to treat it as untrusted data.

The products lock tools in code only where input is untrusted or nobody watches: dots's background researchers are read-only, and Muse's polling scripts get no credentials.

## Several bots

- Grok Bot shares connected apps and a few facts about you across all bots, and makes one bot the front door that receives what you share from the phone. It suggests splitting off a bot only when one kind of request keeps coming back with its own sources and schedule.
- NanoClaw splits bots along privacy lines, such as personal and work. Hermes users like that memories don't mix, but call keeping several in sync "a maintenance nightmare."
- Bots in shared group chats loop on each other, even with caps on rounds.

## Smaller ideas

- Grok Bot's engineers have bots review open pull requests every 30 minutes and merge small, confident changes.
- dots splits a voice call between a speaking model, a child that runs tools, and the main thread, and only says "I sent it" once the main thread confirms. [voice-and-bots.md](./voice-and-bots.md) has more.
- Muse keeps a `PROACTIVE_PREFERENCES.md`: what to tell the user about, when, and how.

Users of all six complain most about cost, then about bots claiming work they didn't do, background jobs failing silently, memory drift, noise, and piles of self-written skills.

## What it could look like in Bica

1. Schedules: Composio triggers as a second way to fire, a script gate, quiet hours by default, a daily cap on unasked messages, backoff on failure, and a pause after days unopened.
2. Phone notifications: push to the iPhone app for what a bot decides you should hear, opening its session. Native code acts on its own and server pages never call it ([native.md](../native.md#native-boundary)), so the app would get them from the server, not from the page.
3. Connected apps: a deny list per app, masked secrets, and a throwaway reader for inbound mail, plus a small "about me" file every bot reads.
4. Memory, as [agent-memory.md](./agent-memory.md) describes.
5. A first run that asks for the bot's name and job in its chat.

Leave out chat channels like Telegram, since Bica is the app; bots in group chats; public skill registries, after OpenClaw's ClawHub shipped hundreds of malicious skills; self-written skills by default; browser logins; payments; and phone calls.

## Open questions

- How much may a routine do unasked? A bot today acts on anything reversible inside what you asked.
- Should one bot be the front door for what you share from the phone?
- Do trigger events wait while Bica is off, or are they lost? Is `subscribe()` dependable, or does it need a public webhook?

## Sources

Most detail comes from each product's docs and, for the closed ones, leaked prompts. The leaks are unverified but match the docs.

- Grok Bot: [docs](https://docs.x.ai/grok-bot/overview), [skills and routines](https://docs.x.ai/grok-bot/skills-routines-and-automations), [engineering guide](https://x.ai/bot/guides/grok-bot-for-engineering), [leaked prompt](https://github.com/asgeirtj/system_prompts_leaks/blob/main/xAI/grok-bot/grok-bot.md), [reconstructed app source](https://github.com/b-nnett/grok-bot-0.18-reconstructed), [usage complaints](https://feedbackbench.com/criteria/billing.md).
- Muse: [How We Designed Muse](https://muse.ai/blog/how-we-designed-muse), [How We Built Safety Into Muse](https://muse.ai/blog/security-and-safety-for-ai-agents-our-approach-with-muse), [leaked home folder](https://github.com/asgeirtj/system_prompts_leaks/tree/main/Meta/muse-agent), [How Muse remembers](https://lianggou.github.io/2026/11/01/how-muse-remembers.html), [reviews](https://www.saner.ai/blogs/honest-muse-ai-reviews).
- dots: [Introducing dots](https://openai.com/index/introducing-dots/), [tasks and memory](https://learn.chatgpt.com/docs/dots/tasks-and-memory), [leaked tools, Dreamer, voice, and skills](https://github.com/asgeirtj/system_prompts_leaks/tree/main/OpenAI/dots).
- OpenClaw: [repo](https://github.com/openclaw/openclaw), [docs](https://docs.openclaw.ai/llms.txt), [dreaming](https://docs.openclaw.ai/concepts/dreaming), [secrets tool](https://docs.openclaw.ai/tools/secrets), [idle cost](https://standardcompute.com/blog/why-does-nobody-talk-about-how-expensive-idle-openclaw-agents-are), [ClawHavoc](https://www.paloaltonetworks.com/blog/security-operations/clawhavoc-ai-agent-skills-poisoning/).
- Hermes Agent: [repo](https://github.com/NousResearch/hermes-agent), [docs](https://hermes-agent.nousresearch.com/docs/), [skill bloat issue](https://github.com/NousResearch/hermes-agent/issues/67582).
- NanoClaw: [repo](https://github.com/nanocoai/nanoclaw), [docs](https://docs.nanoclaw.dev).
- Composio: [triggers](https://docs.composio.dev/docs/triggers), [receiving events](https://docs.composio.dev/docs/setting-up-triggers/subscribing-to-events), [restricting tool access](https://docs.composio.dev/docs/sessions/tool-access), and [How always-on bots work](https://www.youtube.com/watch?v=w2daaLZ5VzA), a vendor's short survey of what every bot shares.
