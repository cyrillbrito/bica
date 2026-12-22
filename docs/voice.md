# Voice calls and dictation

A voice call lets you talk to a session, and dictation lets you speak a prompt on the phone.

## A call

The sound-wave button in the send spot starts a call while nothing is typed. On the home page it starts a new session with the call on it.

The composer then becomes the call panel, with a level meter, photo and share buttons, mute, and end. What is said shows in the transcript. The call goes on when you leave the page, and a pill in the top bar of every other page brings you back, mutes, or ends it.

There is one call at a time, since it has the mic. Call and dictate buttons elsewhere stay but are faded, and tapping one says to end the call first. That way a stray tap can't hang up a conversation.

## Who does what

```
 you ──speech──▶ GPT-Live (OpenAI) ── handoff ──▶ Bica server ── prompt ──▶ the session
     ◀─speech──                     ◀── result ───             ◀─ reply ──
```

GPT-Live is only the voice. It listens, talks, and decides when something needs the agent. The session does the work, with its own model and tools. To you, the two are one: the voice speaks the results as its own work.

- A handoff carries your own words, plus what was said since the last one. It arrives as an ordinary prompt, so everything stays in the transcript, and the agent knows its reply will be spoken.
- A handoff while the agent works joins the run at once, so "no, the other branch" lands before the wrong thing is done.
- You can ask how it's going, or say stop.
- The voice speaks the final reply. If the run ended on a question or an approval card, it says what it waits for.
- It also tells you about runs the call didn't start, such as a [bot](./bots.md) hearing that a session finished.
- Results wait until you have been quiet for a moment, so the voice doesn't talk over you.

## Photos and sharing

You can add photos, or share your screen, or the camera on a phone. The voice can't see any of it, so the images go to the agent with your next handoff: take a picture, then ask "what's wrong with this?". Photos you say nothing about go on their own after a few seconds. Shared frames never do, since they only show what a question is about.

## When a call ends

A silent call hangs up after ten minutes, unless the agent is working, because an open call spends the plan's voice allowance. OpenAI ends any call after two hours. The panel or pill says why a call ended.

What you said after the last handoff still reaches the agent, with your next prompt. So a closing "and clean up the branch after" isn't lost, but a "thanks, bye" doesn't start a run.

## What the voice is told

At the start of a call, the voice learns who it is, how to behave, your own instructions from Settings, and the recent conversation. The session's [agent](./agents.md) decides who it is: a coding session's voice knows the project's file and folder names, and a bot's voice has the bot's name and tone. Names are written out so the voice hears and spells them right.

This setup stays short, because the voice forgets who it is when it gets long. Pace is part of your instructions ("speak slowly"), since GPT-Live has no speed setting. The code is in `packages/server/src/voice/`.

## Dictation

On a phone, the mic button in the composer records until you tap the check, then writes what you said at the cursor. It replaces the keyboard's own dictation, which hears names and code words badly. ChatGPT transcribes the recording and keeps it for 30 days.

## What it needs

Voice needs a ChatGPT plan, signed in as OpenAI Codex (legacy) in Settings → Providers ([models.md](./models.md)). The newer ChatGPT sign-in covers only chat models. It works the way Codex Desktop does, over an unofficial route that may break. Settings → General → Voice calls has the switch, the voice, and your instructions. Without the sign-in, or with voice off, the buttons don't show.

- The mic needs a secure page: localhost, or the Tailscale HTTPS address.
- On iOS, the mic keeps working with the phone locked in Safari and Chrome, but not in web apps on the home screen ([WebKit bug 226620](https://bugs.webkit.org/show_bug.cgi?id=226620)).
- "No sound from your mic" means the browser or the system isn't passing the mic through.

## Sources

- Codex's voice: [handoffs in the user's own words that steer a running task](https://github.com/openai/codex/pull/18761), and [the call's last words saved without a run](https://github.com/openai/codex/pull/50531).
- OpenAI's guides on [prompting GPT-Live](https://developers.openai.com/api/docs/guides/live-prompting) and [delegation](https://developers.openai.com/api/docs/guides/live-delegation).
- OpenClaw, on the ChatGPT route: [it ignores setup instructions](https://github.com/openclaw/openclaw/pull/199052), and [takes them on the `developer` channel](https://github.com/openclaw/openclaw/issues/194114).
- [Timbal](https://docs.timbal.ai/voice/tools): news waits for a quiet line and is spoken together.
- [Hermes Agent](https://github.com/NousResearch/hermes-agent/pull/111102): a forgotten call hangs up, but not while work runs.
- [Wifedive](https://github.com/portpowered/Wifedive/pull/83): a picture of the screen goes with every handoff.
- [How I make apps feel premium](https://youtu.be/MXLF8b15GhQ): giving the transcriber the names it should expect.
