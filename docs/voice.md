# Voice calls and dictation

A voice call lets you talk to a session. The sound-wave button in the send spot starts one while nothing is typed; on the home page it starts a new session with a call. While the agent works, stop takes the spot and the call button sits beside it.

During a call, the composer becomes the call panel: a level meter, what you are saying, photo and share buttons, the model picker, mute, and a red end button. The voice's replies show in the transcript as they are spoken, under a Voice call heading.

The call goes on when you leave its session. Every other page's top bar then shows the call pill, with the level meter, the session's title, mute, and end. The pill opens the session. A call that fails while you are away shows its error there.

A call has the mic, so other sessions can't start a second call or dictate. Their buttons stay, faded, and a tap says to end the call first. Starting there doesn't hang up the first call, since that would end a conversation with one stray tap.

## How it works

```
 you ──speech──▶ GPT-Live (OpenAI) ── handoff ──▶ Bica server ── prompt ──▶ the session
     ◀─speech──                     ◀── result ───             ◀─ reply ──
```

GPT-Live is only the voice. It listens, talks, can be interrupted, and decides when something needs the agent. The session does the work with its own model and tools. It speaks with the voice picked in ChatGPT's settings, and on this route OpenAI picks which GPT-Live model answers.

Handoffs arrive as ordinary prompts, so everything stays in the transcript, and they act like typed ones: they bring an archived session back, and end the agent's wait in `terminal_read`.

### Handoffs

- A handoff carries your own words, plus what was said in the call since the last handoff. The transcript shows those lines once, in the call.
- Every handoff tells the agent its reply will be spoken, so it leads with the answer in plain speech. The agent also sees what the voice said by itself, and corrects it when wrong.
- A handoff while the agent works joins the run at once, so "no, the other branch" lands before the wrong thing is done. Handoffs that join one run share one spoken reply.
- The voice says it's checking only when it hands something off.
- "How's it going" gets the agent's latest turn and its age, and "stop" stops the run.

### What the voice says back

- Progress reaches the voice quietly, without being spoken. The final reply is what it speaks. Long runs never time out.
- A run that ends on an approval card or a question isn't done. The voice says what it waits for, so you answer it, and your answer's run comes back as an update.
- An update is a run the call didn't start, such as a [bot](./bots.md)'s run after a note. The voice tells you unasked, and updates that wait together are spoken as one.
- Results and updates wait until you have been quiet for a few seconds. The browser tells the server as soon as your mic is louder than the voice's echo, since the transcript lags. A turn left open, such as after a trailing "um", or endless noise like a TV, holds a result only so long.

### Photos

The photo button adds photos, and on a phone it can open the camera. The voice can't see them, so they go with the next handoff: take a picture, then ask "what's wrong with this?". After a few quiet seconds they go to the agent on their own, and its reply comes back as an update. The panel says "Sending the photo to the agent…" until it has gone.

### Sharing the screen or camera

The share button shares your screen, or on a phone the camera, with a small preview in the panel. The voice can't see it either, so frames go to the agent. As you talk, the browser takes a frame every few seconds when the picture changed, and the newest goes with the next handoff, labelled as what was on screen while you spoke. Frames never go alone. The voice is told when sharing starts and stops, so it hands off questions about the screen instead of guessing.

### When the call ends

A call silent for 10 minutes while nothing runs is hung up, since an open call spends the plan's voice allowance. When the server side ends a call, from that hang-up, OpenAI's 2-hour limit, or a drop, the panel or pill says why.

What was said after the last handoff goes into the session's context without starting a run. The agent reads it with your next prompt, so a closing "and clean up the branch after" isn't lost. Photos still waiting go with those words and do start a run.

## What the voice is told

The voice module, `packages/server/src/voice/`, knows nothing about bots or projects. At the start of a call the voice is told four things, in order:

- Who it is, from the session's [agent](./agents.md), and the names you may say. To you, the voice and the agent are one: it speaks the agent's results as its own work. Without this, GPT-Live says it is ChatGPT.
- The call's rules: when to talk, when to hand off, and how to speak results, with no filler sounds.
- Your instructions from Settings → General → Voice calls, such as "speak slowly". GPT-Live has no speed setting, so pace is asked for here.
- The recent conversation, so "continue" makes sense.

Each agent decides its own part:

- Coding: the voice is that session's agent. Its names are "Bica", the branch, and the project's file and folder names.
- Bot: the voice is the [bot](./bots.md), with its name and its `SOUL.md` tone. Its names are "Bica", the bot's name, your projects, and your open sessions' titles.

Names are written out so the voice hears and spells them right. The setup stays short, because a long one loses its start and the voice forgets who it is.

The ChatGPT route ignores instructions sent at call setup. So once the call starts, Bica sends all four parts on the `developer` channel, which the voice keeps as instructions, even when a long call is compacted ([openclaw#194114](https://github.com/openclaw/openclaw/issues/194114)). Each part is labelled as setup from Bica, with an instruction to stay quiet until you speak.

## Dictation

On a phone, the mic button in the composer records until you tap its check, then writes what you said at the cursor. A cross throws the recording away. It replaces the keyboard's dictation, which hears names and code words badly. The recording goes to ChatGPT's transcription, the one Codex Desktop uses, and ChatGPT keeps it for 30 days.

## Sign-in

Calls and dictation need the OpenAI Codex (legacy) provider in Settings → Providers ([models.md](./models.md#providers)). Sign in with ChatGPT under OpenAI covers only chat models. Both run on the plan, the way Codex Desktop does, over an unofficial route that may break.

Settings → General → Voice calls always shows. Without the sign-in it says what to connect. With it, it has a switch for calls and dictation, the voice, and your instructions. Same as ChatGPT uses the voice picked in ChatGPT. Without the sign-in or with voice off, the call and dictate buttons don't show.

## Limits

- One call at a time per browser tab, and no dictation during it.
- Phone browsers can't share the screen, so share uses the camera there.
- The mic needs a secure page: localhost or the Tailscale HTTPS address.
- On iOS, the mic keeps working with the phone locked in Safari and Chrome, but not in web apps added to the home screen ([WebKit bug 226620](https://bugs.webkit.org/show_bug.cgi?id=226620)).
- "No sound from your mic" means the browser or the system isn't passing the mic through, not a Bica or OpenAI fault.

## Sources

- openai/codex [methods_v2.rs](https://github.com/openai/codex/blob/f1affbac/codex-rs/codex-api/src/endpoint/realtime_websocket/methods_v2.rs) and [#18761](https://github.com/openai/codex/pull/18761): Codex's voice passes "the user's own words", steers a running task, and sends what was said since the last handoff.
- ChatGPT, [ChatGPT Voice](https://learn.chatgpt.com/docs/features/voice): progress, blockers, and results from Codex tasks come back while you talk.
- OpenAI, [Prompting GPT-Live](https://developers.openai.com/api/docs/guides/live-prompting) and [Delegation and tools](https://developers.openai.com/api/docs/guides/live-delegation): the policy headings, "delegate when" lists, and that a spoken "I'm checking that" doesn't start any work.
- Timbal, [Using tools](https://docs.timbal.ai/voice/tools): news waits for a quiet line, and news that waits together is spoken in one turn.
- openai/codex [#61259](https://github.com/openai/codex/pull/61259): the voice model and the account's own voice.
- openai/codex [#29918](https://github.com/openai/codex/pull/29918) and [#50531](https://github.com/openai/codex/pull/50531): what was said after the last handoff reaches the agent when the call ends, saved without asking the model.
- oh-my-pi's [live controller](https://github.com/can1357/oh-my-pi/blob/403931b9/packages/coding-agent/src/live/controller.ts): mic louder than 0.65 of the voice's level counts as the user, not echo.
- OpenClaw [#199052](https://github.com/openclaw/openclaw/pull/199052): GPT-Live on the ChatGPT route ignores setup instructions but follows them as context sent after `session.started`.
- OpenClaw [#194114](https://github.com/openclaw/openclaw/issues/194114): the same route takes a `developer` channel, which counts as instructions and speaks nothing.
- oh-my-pi's [live protocol](https://github.com/can1357/oh-my-pi/blob/403931b9/packages/coding-agent/src/live/protocol.ts): `session.context.append` on the same Codex route.
- [How I make apps feel premium](https://youtu.be/MXLF8b15GhQ): a calorie app gives its dictation the nearby restaurant names so it hears them right.
- OpenAI, [WebRTC: share video](https://developers.openai.com/api/docs/guides/voice-webrtc) and [Managing GPT-Live sessions](https://developers.openai.com/api/docs/guides/live-conversations): video on the same connection, `speech_eagerness`, and standby, which the API route has and the ChatGPT route doesn't.
- NeoPi [#803](https://github.com/PsychedelicShayna/neopi/issues/803): the ChatGPT route accepts any model name and checks only the voice.
- Wifedive [#83](https://github.com/portpowered/Wifedive/pull/83): a picture of the window in front goes with every handoff.
- Hermes Agent [#111102](https://github.com/NousResearch/hermes-agent/pull/111102): a forgotten GPT-Live call hangs up after a quiet spell, but not while delegated work runs.
