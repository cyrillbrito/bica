import type { EntryId } from '@earendil-works/pi-durable';

import { withCallWords } from '@bica/shared/transcript';
import { settings } from '../settings';
import { heard } from './heard';
import {
  APPEND_BYTES,
  chunks,
  connect,
  transcribe as transcribeAudio,
  type LiveEvent,
} from './openai';
import * as prompt from './prompt';
import { voiceSession, type Ending } from './session';
import { track } from '../telemetry/telemetry';

const VOICE_OFF = 'Voice is off: Settings → General → Voice calls';

/** Dictation, unless voice is off in Settings. */
export function transcribe(audio: string, mimeType: string) {
  if (!settings().voice.enabled) throw new Error(VOICE_OFF);
  return transcribeAudio(audio, mimeType);
}

/*
 * Voice calls on a session (docs/voice.md). GPT-Live talks with the user in
 * the browser over WebRTC and hands work to the session ("client
 * delegation"); this server answers each handoff with how the session's run
 * ended. The wire is openai.ts, the words prompt.ts, the session session.ts.
 */

// A handoff claims its run's end within this; an end still unclaimed after
// it came from a run the call didn't start.
const CLAIM_MS = 2000;
// The conversation so far that the voice hears at the start. The whole
// setup has to stay short: at 16 pieces the voice knew the conversation but
// said it was ChatGPT; at 9 it held both.
const RECENT_CHARS = 1200;
// A call nobody speaks in while nothing runs was forgotten: hung up, since
// it spends the plan's voice allowance (Hermes hangs up after 5 minutes).
const IDLE_MS = 10 * 60_000;
const IDLE_CHECK_MS = 30_000;

// Why the server ended a call, for the browser to show; the user's own
// hang-up has none.
type Reason = 'idle' | 'closed';
const REASONS: Record<Reason, string> = {
  idle: 'Hung up after 10 minutes of quiet',
  closed: 'The call ended on OpenAI’s side',
};
// Calls last at most 2 hours on OpenAI's side.
const LIMIT = 'Calls end after 2 hours. Start another to go on';

type Call = {
  stop: (reason?: Reason) => void;
  heardMic: () => void;
};
const calls = new Map<string, Call>();
// Ended calls' reasons, kept a minute for the browser to ask.
const ended = new Map<string, string>();

/**
 * Starts a call on a session: forwards the browser's WebRTC offer and
 * returns OpenAI's answer. Audio then flows browser ↔ OpenAI; the events
 * come here.
 */
export async function startCall(sessionId: string, sdp: string) {
  const voice = settings().voice;
  if (!voice.enabled) throw new Error(VOICE_OFF);
  const session = await voiceSession(sessionId);
  const [recent, brief] = await Promise.all([
    session.recent(RECENT_CHARS),
    session.brief(),
  ]);
  // The ChatGPT route ignores the instructions sent at setup and refuses to
  // change them later, so the setup goes again on the `developer` channel
  // once the call starts (openclaw#194114). Setup keeps it too, as Codex
  // sends it there.
  const setup = [
    prompt.rules(brief, voice),
    recent && prompt.recentContext(recent),
  ]
    .filter(Boolean)
    .join('\n\n');
  const line = await connect(sdp, setup, voice.voice);
  const { callId, append, open } = line;

  const said = heard((l) => session.save(l));
  const quiet = () => said.quiet(open);
  // Anything said or done in the call, for the idle hang-up.
  let active = Date.now();
  const touch = () => void (active = Date.now());
  let expiresAt = 0;
  // A result is the voice's cue to speak, so it waits for the user to finish.
  const result = async (delegation: string, text: string) => {
    await quiet();
    append(text, delegation);
  };

  // Handoffs waiting for their run to end, oldest first, and the replies
  // given, so each reaches the voice once.
  const waiting: string[] = [];
  const answered = new Set<EntryId>();
  let latest = { text: '', at: 0 };
  // On `commentary`, as Codex sends its quiet status: with no channel this
  // route speaks it.
  const stopProgress = session.onProgress((text) => {
    touch();
    latest = { text, at: Date.now() };
    if (waiting[0]) append(text, waiting[0], 'commentary');
  });
  // A run the call didn't start, such as a bot hearing that a session
  // finished: the voice tells the user, as Codex's voice brings back results
  // and blockers on its own. The first update waits for a quiet moment and
  // the rest join it, so a bot hearing from three sessions speaks once.
  const updates: Ending[] = [];
  const update = async (ending: Ending) => {
    touch();
    if (updates.push(ending) > 1) return;
    await quiet();
    append(prompt.update(updates.splice(0)), null, 'speakable');
  };
  const stopRuns = session.onRunEnd((ending) =>
    setTimeout(() => {
      if (open() && !(ending.answer && answered.has(ending.answer)))
        void update(ending);
    }, CLAIM_MS),
  );

  async function delegate(delegation: string, request: string) {
    if (request === prompt.STATUS) {
      const busy = await session.busy();
      const step =
        latest.text && `${ago(latest.at)}: ${latest.text.slice(0, 400)}`;
      return result(
        delegation,
        prompt.finalMessage(prompt.status(busy, step), []),
      );
    }
    if (request === prompt.CANCEL) {
      const dropped = (await session.stop()).map((p) => p.prompt);
      return result(
        delegation,
        prompt.finalMessage(
          `I stopped the current work.${dropped.length ? ` Your queued prompts were dropped: ${dropped.join('; ')}` : ''}`,
          [],
        ),
      );
    }
    waiting.push(delegation);
    try {
      const ending = await session.ask(
        withCallWords(request, said.take(request)),
        request,
      );
      const covered = !!ending.answer && answered.has(ending.answer);
      if (ending.answer) answered.add(ending.answer);
      await result(
        delegation,
        covered
          ? prompt.finalMessage(prompt.COVERED, [])
          : prompt.finalMessage(ending.text, ending.waits),
      );
    } finally {
      waiting.splice(waiting.indexOf(delegation), 1);
    }
  }

  const handle = (event: LiveEvent) => {
    const { type, item } = event;
    // Mic audio streams in all call long, silence too: only words count.
    if (type?.endsWith('transcript.added') || type?.startsWith('delegation.'))
      touch();
    switch (type) {
      case 'session.started': {
        expiresAt = (event.session?.expires_at ?? 0) * 1000;
        const parts = chunks(setup, APPEND_BYTES - 120);
        parts.forEach((part, i) =>
          append(prompt.setupPart(part, i, parts.length), null, 'developer'),
        );
        return;
      }
      case 'input_transcript.added':
        if (item?.text) said.piece('you', item.text);
        return;
      case 'output_transcript.added':
        if (item?.text) said.piece('voice', item.text);
        return;
      case 'turn.done':
        said.done(
          event.turn?.role === 'user' ? 'you' : 'voice',
          event.turn?.transcript,
        );
        return;
      case 'delegation.created': {
        if (item?.target !== 'client') return;
        const request = (item.content ?? [])
          .map((c) => c.text ?? '')
          .join('\n')
          .trim();
        if (!request) return;
        delegate(item.id, request).catch((error: unknown) => {
          console.error('[voice] handoff', error);
          return result(
            item.id,
            prompt.finalMessage(
              `That failed: ${error instanceof Error ? error.message : String(error)}`,
              [],
            ),
          );
        });
        return;
      }
      case 'error':
        console.error('[voice]', event);
    }
  };
  line.socket.addEventListener('message', ({ data }) => {
    let event: LiveEvent;
    try {
      event = JSON.parse(
        typeof data === 'string' ? data : Buffer.from(data).toString('utf8'),
      );
    } catch {
      return;
    }
    handle(event);
  });

  const connected = Date.now();
  const idle = setInterval(async () => {
    if (waiting.length || Date.now() - active < IDLE_MS) return;
    if (await session.busy().catch(() => true)) return touch();
    // Spoken to while that was checked.
    if (Date.now() - active >= IDLE_MS) call.stop('idle');
  }, IDLE_CHECK_MS);
  const call: Call = {
    heardMic: () => {
      touch();
      said.heardMic();
    },
    stop: (reason) => {
      if (!calls.delete(callId)) return;
      clearInterval(idle);
      if (reason) {
        const near = expiresAt && Date.now() > expiresAt - 60_000;
        ended.set(
          callId,
          reason === 'closed' && near ? LIMIT : REASONS[reason],
        );
        setTimeout(() => ended.delete(callId), 60_000);
      }
      // Hung up mid-sentence: keep what was said so far.
      said.done('you');
      said.done('voice');
      stopProgress();
      stopRuns();
      line.close();
      const lines = said.take();
      if (lines.length) session.saveLastWords(prompt.lastWords(lines));
      track('voice_call_end', {
        duration_ms: Date.now() - connected,
        reason: reason ?? 'user',
      });
    },
  };
  calls.set(callId, call);
  line.socket.addEventListener('close', () => call.stop('closed'));
  line.socket.addEventListener('error', () => call.stop('closed'));

  return { sdp: line.sdp, callId };
}

/** Hangs up; answers why the server ended it first, if it did. */
export function stopCall(callId: string, dropped = false) {
  calls.get(callId)?.stop(dropped ? 'closed' : undefined);
  return ended.get(callId) ?? null;
}

/** The browser's mic hears the user, ahead of their transcript. */
export function heardMic(callId: string) {
  calls.get(callId)?.heardMic();
}

function ago(at: number) {
  const seconds = Math.round((Date.now() - at) / 1000);
  return seconds < 90
    ? `${seconds} seconds ago`
    : `${Math.round(seconds / 60)} minutes ago`;
}
