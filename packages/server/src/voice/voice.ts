import type { EntryId } from '@earendil-works/pi-durable';

import type { PromptImage } from '@bica/shared/protocol';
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

// Photos no handoff took go on their own: after this long without the user
// talking, or when the call ends. A photo followed by "log this" still goes
// with those words, and one sent in silence isn't left waiting.
const PHOTOS_ALONE_MS = 5000;
// A handoff claims its run's end within this; an end still unclaimed after
// it came from a run the call didn't start.
const CLAIM_MS = 2000;
// The conversation so far that the voice hears at the start. The whole
// setup has to stay short: at 16 pieces the voice knew the conversation but
// said it was ChatGPT; at 9 it held both.
const RECENT_CHARS = 1200;

type Call = {
  stop: () => void;
  heardMic: () => void;
  // Resolves once the photos go to the agent.
  photos: (images: PromptImage[]) => Promise<void>;
};
const calls = new Map<string, Call>();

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
    latest = { text, at: Date.now() };
    if (waiting[0]) append(text, waiting[0], 'commentary');
  });
  // A run the call didn't start, such as a bot hearing that a session
  // finished: the voice tells the user, as Codex's voice brings back results
  // and blockers on its own. The first update waits for a quiet moment and
  // the rest join it, so a bot hearing from three sessions speaks once.
  const updates: Ending[] = [];
  const update = async (ending: Ending) => {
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

  // Photos the user added since the last handoff: the voice can't see them,
  // so they ride along with the next one, or go alone.
  const photos: PromptImage[] = [];
  const photosSent: (() => void)[] = [];
  let photosTimer: ReturnType<typeof setTimeout> | undefined;
  const takePhotos = () => {
    clearTimeout(photosTimer);
    for (const sent of photosSent.splice(0)) sent();
    return photos.splice(0);
  };
  const sendPhotos = (why: string) => {
    const images = takePhotos();
    if (!images.length) return;
    // The reply comes back as a run the call didn't start.
    session
      .ask(withCallWords(why, said.take()), 'Photos from a call', images)
      .catch((error: unknown) => console.error('[voice] photos alone', error));
  };
  const photosLater = () => {
    clearTimeout(photosTimer);
    photosTimer = setTimeout(() => {
      if (!open()) return;
      // Talking: the voice may be about to hand them off with the words.
      if (said.talking()) return photosLater();
      sendPhotos(prompt.PHOTOS_ALONE);
    }, PHOTOS_ALONE_MS);
  };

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
      await session.abort();
      return result(
        delegation,
        prompt.finalMessage('I stopped the current work.', []),
      );
    }
    const images = takePhotos();
    waiting.push(delegation);
    try {
      const ending = await session.ask(
        withCallWords(request, said.take(request)),
        request,
        images,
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
    switch (type) {
      case 'session.started': {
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
  const call: Call = {
    photos: (images) => {
      photos.push(...images);
      append(prompt.photosAdded(images.length), null);
      photosLater();
      return new Promise<void>((resolve) => photosSent.push(resolve));
    },
    heardMic: () => said.heardMic(),
    stop: () => {
      if (!calls.delete(callId)) return;
      // Hung up mid-sentence: keep what was said so far.
      said.done('you');
      said.done('voice');
      stopProgress();
      stopRuns();
      line.close();
      // What no handoff took still reaches the agent: photos ask it to look,
      // so they start a run, and words wait in its context.
      if (photos.length) sendPhotos(prompt.PHOTOS_AFTER_CALL);
      else {
        const lines = said.take();
        if (lines.length) session.saveLastWords(prompt.lastWords(lines));
      }
      track('voice_call_end', {
        session: sessionId,
        duration_ms: Date.now() - connected,
      });
    },
  };
  calls.set(callId, call);
  track('voice_call_start', { session: sessionId });
  line.socket.addEventListener('close', call.stop);
  line.socket.addEventListener('error', call.stop);

  return { sdp: line.sdp, callId };
}

export function stopCall(callId: string) {
  calls.get(callId)?.stop();
}

/** The browser's mic hears the user, ahead of their transcript. */
export function heardMic(callId: string) {
  calls.get(callId)?.heardMic();
}

/** Adds photos to a call; resolves once they go to the agent. */
export function addPhotos(callId: string, images: PromptImage[]) {
  const call = calls.get(callId);
  if (!call) throw new Error('The call has ended');
  return call.photos(images);
}

function ago(at: number) {
  const seconds = Math.round((Date.now() - at) / 1000);
  return seconds < 90
    ? `${seconds} seconds ago`
    : `${Math.round(seconds / 60)} minutes ago`;
}
