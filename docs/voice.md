# Voice calls and dictation

A voice call lets you talk to a session. The sound-wave button in the send spot starts one while nothing is typed, as in ChatGPT, and on the home page it starts a new session with a call on it. While the agent works, stop takes the spot and the call button sits beside it.

During the call, the composer becomes the call panel: a level meter, what you are saying, the photo and share buttons, the model picker, mute, and a red end button. Your words stay in the panel until their line is saved, as a typed prompt stays in the composer until sent. The voice's replies show in the transcript as they are spoken, under a Voice call heading, while the panel says "Speaking".

The call goes on when you leave its session's page. Every other page's top bar then shows the call pill: the level meter, the session's title, mute, and end. The pill opens the session, and on a phone it drops the title. A call that fails while you are away shows its error there until you close it.

A call has the mic, so other sessions can't start a second call or dictate while it connects or runs. Their call and dictate buttons stay in place, faded, and a tap says to end the call first. Starting there doesn't hang up the first call, since that would end a conversation with one stray tap, and the pill is always one tap from ending it.

## How it works

```
 you ──speech──▶ GPT-Live (OpenAI) ── handoff ──▶ Bica server ── prompt ──▶ the session
     ◀─speech──                     ◀── result ───             ◀─ reply ──
```

GPT-Live is only the voice, speaking with the voice picked in ChatGPT's settings, as in Codex. On the ChatGPT route OpenAI picks which GPT-Live model answers: the route takes any model name and reports none back. It listens, talks, can be interrupted, and decides when something needs the agent. The session does the work with its own model and tools. Handoffs arrive as ordinary prompts, so everything stays in the transcript, and they act as typed ones: they bring an archived session back, and they end the agent's wait in `terminal_read`.

### Handoffs

- A handoff carries your own words: the voice is asked not to rephrase you, and Bica adds what was said in the call since the last handoff, leaving out your last line when the request already repeats it. The transcript shows those lines once, in the call.
- Every handoff tells the agent that its reply will be spoken, so it leads with the answer in a sentence or two of plain speech, with no headings or bold labels. Since the voice answers some things by itself, the agent also sees the voice's lines, and corrects one that got something wrong.
- A handoff while the agent works joins the run at once, so "no, the other branch" lands before the wrong thing is done. Handoffs that joined the same run share one reply, spoken once.
- The voice is told to say it's checking only when it hands something off: GPT-Live otherwise says "on it" with nothing running.
- "How's it going" gets the agent's latest turn and how long ago it was, and "stop" stops the run.

### What the voice says back

- Progress reaches the voice on the `commentary` channel, which it reads without speaking, as Codex sends its quiet status; with no channel, this route speaks it. The final reply is the result to speak. Long runs never time out, and the voice isn't told every so often that the work is still alive: it said "still working" aloud each time.
- A run that ends on an approval card or a question isn't done, and often has no reply text. The result says what it waits for, such as "an approval card: GMAIL_BATCH_MODIFY_MESSAGES. It hasn't run yet", so the voice tells you to answer it instead of saying the work is done. Your answer starts a new run, which comes back as an update.
- An update is a run the call didn't start, such as a [bot](./bots.md)'s run after a note that a session finished or asks something. The voice tells you about it unasked, and updates that wait together are spoken as one.
- Results and updates wait until you have been quiet for a few seconds, since a closed turn is often only a pause. Your transcript lags your voice by a second or more, so the browser also tells the server as soon as your mic is louder than the voice's echo. GPT-Live can keep your turn open for minutes after a trailing "um", so an open turn counts as quiet after a longer pause, and sound that never stops, such as a TV, holds a result only so long.

### Photos

The photo button in the call panel adds photos, and on a phone it can open the camera. The voice can't see them, so they wait on the server and go with the next handoff: take a picture, then ask "what's wrong with this?". If you say nothing for a few seconds, they go to the agent on their own, and its reply comes back as an update. The call panel says "Sending the photo to the agent…" until the photo has gone, as `pi-live-codex` keeps its attached badge, so a photo never looks handled while it waits.

### Sharing the screen or camera

The share button shares your screen, or on a phone the camera, and a small preview in the call panel shows what is shared. The voice can't see it: the ChatGPT route accepts a video track, but its model never read a word from one in testing. So, like photos, what you share goes to the agent. As you talk, the browser takes a frame at most every few seconds, and only when the picture changed, and the newest one goes with the next handoff, labelled as what was on screen while you said it. "Why is this red?" reaches the agent with the screen it's about. Frames never go alone, and stopping the share drops the one waiting. The voice is told quietly when sharing starts and stops, so it hands off questions about the screen instead of guessing.

### When the call ends

A call nobody speaks in for 10 minutes while nothing runs was forgotten, and Bica hangs it up, since an open call spends the plan's voice allowance. When the call ends on the server's side, from that hang-up, OpenAI's 2-hour limit, or OpenAI dropping it, the call panel or the pill says why until you close it.

What was said after the last handoff goes into the session's context without starting a run, as Codex keeps a call's last words. The agent reads them with your next prompt, so a closing "and clean up the branch after" isn't lost. A run of their own would mostly answer "thanks, bye". The transcript shows them once, in the call. Photos still waiting go to the agent with those words and start a run, since they ask it to look.

## What the voice is told

The voice module, `packages/server/src/voice/`, is only the call, and knows nothing about bots or projects:

- `openai.ts` is the wire: the sign-in, the WebRTC offer, the sideband socket, and context sent in pieces under the size cap.
- `prompt.ts` holds every word GPT-Live is told, laid out as OpenAI's [GPT-Live prompting guide](https://developers.openai.com/api/docs/guides/live-prompting) suggests: who it is, then its backchannel, interruption, and delegation policies, kept short since the guide finds overlapping rules do harm.
- `heard.ts` keeps what was said, for the transcript and the next handoff, and whether you are talking.
- `session.ts` is the session side. A run's end and what it waits on come from the same places that tell a parent session ([orchestration.md](./orchestration.md#who-hears-what)): `sessions/runs.ts` and `readSession`.
- `voice.ts` ties them together.

What the voice is told at the start of a call comes from four places, in this order:

1. The session's [agent](./agents.md) says who the voice is, and gives the names you may say. To you, the voice and the agent are one: the voice speaks the agent's results as its own work, and takes its name. Without that, GPT-Live answers "who are you" by itself and says it is ChatGPT.
2. The call's rules: when to talk, when to hand off, and how to speak results. No fillers or listening sounds: a few "mm-hmm"s an answer got in the way.
3. The instructions in Settings → General → Voice calls, the same for every call, such as "speak slowly". GPT-Live has no speed setting, so pace is asked for here.
4. The recent conversation, so "continue" makes sense.

Each agent decides its own part:

- Coding: the voice is that session's agent. Its names are "Bica", the branch, and the project's file and folder names, such as "CommitBox".
- Bot: the voice is the [bot](./bots.md), with its name and the tone in its `SOUL.md`. It talks about all your work, so its names are "Bica", the bot's name, your projects, and your open sessions' titles, newest first.

The call writes the names out so the voice hears and spells them right. The names and the conversation are both kept short, because the setup reaches the voice in pieces of 500 bytes at most, and a long one loses its start: at 16 pieces the voice knew the conversation but said it was ChatGPT, and at 9 it held both.

The ChatGPT route ignores the instructions sent when the call is set up, and refuses to change them later. Without them the voice answers as ChatGPT and follows none of Bica's rules. So once the call starts, Bica sends all four parts again on the `developer` channel, which the voice takes as instructions and keeps when a long call is compacted ([openclaw#194114](https://github.com/openclaw/openclaw/issues/194114)). Each part starts with a label saying it is setup from Bica, not you, and to stay quiet until you speak. Bica used to send the rules on the quiet `commentary` channel instead, and the conversation only at setup. The voice answered each piece with "Understood", lost the rules on a long setup, and never heard the conversation at all, so it started every call unaware of the session.

## Dictation

On a phone, the mic button in the composer records until you tap its check, then writes what you said where the cursor is. While it records, the text is locked and the toolbar shows a level meter, the time, and a cross that throws the recording away. It replaces the keyboard's own dictation, which hears names and code words badly. The recording goes to ChatGPT's transcription, the one Codex Desktop dictates with, and ChatGPT keeps it for 30 days.

## Sign-in

Calls and dictation need the OpenAI Codex (legacy) provider in Settings → Providers ([models.md](./models.md#providers)). Settings → General → Voice calls always shows, so voice can be found: without the sign-in it says what to connect, and with it, it holds a switch that turns calls and dictation off, the voice, and the instructions. The voice list is Codex's, since there's no call that lists them, less the few the route refuses, and Same as ChatGPT sends none, so the voice picked in ChatGPT speaks. The API's GPT-Live settings for reply eagerness and standby end the call on this route, so pace stays in the instructions. Without the sign-in or with voice off, the call and dictate buttons don't show, and the empty composer's send spot is a faded send. The newer Sign in with ChatGPT under OpenAI only covers chat models, so it doesn't work for them. Both run on the plan, the way the `pi-live-codex` extension and Codex Desktop do. That route is unofficial and may break.

## When a call goes wrong

If the mic sends pure silence from the start, without even room noise, the call panel says "No sound from your mic". Once it has heard you, only the system muting or ending the mic brings that back, since iOS sends pure silence between words. In that case the browser or the system isn't passing the mic through, and the server and OpenAI aren't to blame.

## Limits

- One call at a time per browser tab, and no dictation while it runs.
- Phone browsers can't share the screen, so the share button there shares the camera.
- The mic needs a secure page: localhost or the Tailscale HTTPS address.
- On iOS, the mic keeps working with the phone locked in Safari and Chrome, but not in web apps added to the home screen ([WebKit bug 226620](https://bugs.webkit.org/show_bug.cgi?id=226620)).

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
