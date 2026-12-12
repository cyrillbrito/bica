import { createSignal } from 'solid-js';

import { request, useTopicWhenReady } from '../socket/socket';
import { toPromptImage } from '../sessions/images';
import { errorText } from '../ui/errors';
import { toast } from '@bica/ui/toast/Toast';
import type { Message } from '@bica/shared/transcript';

/**
 * Whether calls and dictation can work: they need the OpenAI Codex (legacy)
 * sign-in (docs/voice.md). True until the providers load, so their buttons
 * don't flash away for everyone who has it.
 */
export function useVoiceSignedIn() {
  const catalog = useTopicWhenReady('models', () => ({}));
  return () =>
    catalog()?.providers.some((p) => p.id === 'openai-codex') ?? true;
}

/** Signed in, and not turned off in Settings → General → Voice calls. */
export function useVoiceReady() {
  const signedIn = useVoiceSignedIn();
  const settings = useTopicWhenReady('settings', () => ({}));
  return () => signedIn() && (settings()?.voice.enabled ?? true);
}

// One voice call at a time, on one session. The browser owns the mic and the
// speaker (with echo cancellation); the server passes handoffs to the session.

type Who = 'you' | 'voice';

export type CallState = {
  sessionId: string;
  phase: 'connecting' | 'live' | 'error';
  muted: boolean;
  // Who is talking right now, if anyone.
  talking?: Who;
  // What is being said right now; once said, it is in the transcript.
  caption?: string;
  error?: string;
  // The mic gives pure silence, not even room noise: the browser or the
  // system isn't passing it through.
  micSilent?: boolean;
  // On photos being added: shown until they reach the agent, then for a
  // moment.
  photoNote?: { text: string; failed?: boolean };
};

// A real mic always picks up some noise; a dead track reads exactly zero.
const DEAD_RMS = 1e-5;
const DEAD_MS = 4000;
// A mic louder than this and than the voice's echo is the user talking, as
// oh-my-pi's live mode decides. Told a second before their transcript
// arrives, the server holds news for a quiet moment sooner.
const TALK_RMS = 0.03;
const ECHO_RATIO = 0.65;
const TALK_EVERY_MS = 1000;

const [call, setCall] = createSignal<CallState | undefined>(undefined, {
  name: 'voiceCall',
});
export { call };

/**
 * A call holds the mic, connecting or live; a failed one doesn't. One mic at
 * a time: while it does, other sessions can't start a call or dictate.
 */
export function micInCall() {
  const c = call();
  return !!c && c.phase !== 'error';
}

/** Says why the mic is taken, for a tap on a call or dictate button. */
export function micTakenNotice() {
  toast.info('A voice call has the mic. End it first, from the top bar.');
}

/**
 * The transcript with what the voice is saying right now at its end, so its
 * replies read in the conversation as they are spoken. Your own words stay in
 * the call panel until their line is saved, as a typed prompt stays in the
 * composer until sent.
 */
export function withLiveVoice(sessionId: string, list: Message[]): Message[] {
  const c = call();
  const live = c?.talking === 'voice' && c.caption?.trim();
  if (c?.sessionId !== sessionId || !live) return list;
  const last = list.at(-1);
  if (last?.kind !== 'call')
    return [...list, { key: 'live-voice', kind: 'call', lines: [], live }];
  // The saved line can land before the caption clears; show it once.
  const saved = last.lines.at(-1);
  if (saved?.who === 'voice' && saved.text.startsWith(live)) return list;
  return [...list.slice(0, -1), { ...last, live }];
}

let current:
  | {
      end: () => void;
      mic?: MediaStream;
      callId?: string;
      level: (who: Who) => number;
    }
  | undefined;

function update(change: Partial<CallState>) {
  return setCall((c) => (c ? { ...c, ...change } : c));
}

/** How loud you or the voice are right now, 0 to 1. Read every frame. */
export function level(who: Who) {
  return current?.level(who) ?? 0;
}

/**
 * Starts a call. The session may still be being created: the mic and the
 * audio start in the click either way, which phones require.
 */
export async function startCall(session: string | Promise<string>) {
  current?.end();
  setCall({
    sessionId: typeof session === 'string' ? session : '',
    phase: 'connecting',
    muted: false,
  });
  const pc = new RTCPeerConnection();
  const audio = new Audio();
  audio.autoplay = true;
  const meters = new AudioContext();
  const analysers: Partial<Record<Who, AnalyserNode>> = {};
  const meter = (who: Who, stream: MediaStream) => {
    const analyser = meters.createAnalyser();
    analyser.fftSize = 512;
    meters.createMediaStreamSource(stream).connect(analyser);
    analysers[who] = analyser;
  };
  const samples = new Float32Array(512);
  const rms = (who: Who) => {
    const analyser = analysers[who];
    if (!analyser) return 0;
    analyser.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const s of samples) sum += s * s;
    return Math.sqrt(sum / samples.length);
  };
  let callId: string | undefined;
  let watch: ReturnType<typeof setInterval> | undefined;
  let listen: ReturnType<typeof setInterval> | undefined;
  const self: NonNullable<typeof current> = {
    end: () => end(),
    // Speech sits around 0.02–0.2 RMS; stretch that over the meter.
    level: (who) => Math.min(1, rms(who) * 6),
  };
  current = self;
  photosOut = 0;
  const end = (error?: string) => {
    if (current !== self) return;
    current = undefined;
    clearInterval(watch);
    clearInterval(listen);
    pc.close();
    self.mic?.getTracks().forEach((t) => t.stop());
    audio.srcObject = null;
    void meters.close();
    if (callId) void request('voice.stop', { callId });
    setCall(error ? (c) => c && { ...c, phase: 'error', error } : undefined);
  };

  try {
    self.mic = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    if (current !== self) return self.mic.getTracks().forEach((t) => t.stop());
    const track = self.mic.getAudioTracks()[0]!;
    // Created in the tap, but the mic prompt may have taken it out of it.
    void meters.resume();
    meter('you', self.mic);
    pc.addTrack(track, self.mic);
    // Pure silence for a while means the mic isn't reaching the call. Only
    // trusted while the meter runs, since a suspended one reads zero too,
    // and only until the mic is first heard: iOS gates the pauses between
    // words to exact zeros, so later silence is a false alarm. After that,
    // only the system muting or ending the track counts.
    let silentSince = Date.now();
    let heard = false;
    watch = setInterval(() => {
      if (meters.state !== 'running' || call()?.muted) {
        silentSince = Date.now();
        return;
      }
      const silent = rms('you') < DEAD_RMS;
      if (!silent) {
        silentSince = Date.now();
        heard = true;
      }
      const dead = heard
        ? track.muted || track.readyState === 'ended'
        : silent && Date.now() - silentSince > DEAD_MS;
      if (dead === !!call()?.micSilent) return;
      update({ micSilent: dead });
    }, 500);
    let toldTalking = 0;
    listen = setInterval(() => {
      if (!callId || call()?.muted || Date.now() - toldTalking < TALK_EVERY_MS)
        return;
      if (rms('you') < Math.max(TALK_RMS, rms('voice') * ECHO_RATIO)) return;
      toldTalking = Date.now();
      void request('voice.talking', { callId }).catch(() => {});
    }, 150);
    pc.ontrack = (e) => {
      const stream = e.streams[0];
      if (!stream) return;
      audio.srcObject = stream;
      meter('voice', stream);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') update({ phase: 'live' });
      if (pc.connectionState === 'failed') end('Connection lost');
    };

    // The same events the server gets; here for the captions.
    const events = pc.createDataChannel('oai-events');
    // Transcripts arrive in pieces, or whole so far; either way, grow. Pieces
    // can trail the end of a turn, so a caption also clears after a pause.
    let quiet: ReturnType<typeof setTimeout> | undefined;
    const hush = () => {
      clearTimeout(quiet);
      update({ talking: undefined, caption: undefined });
    };
    const say = (who: Who, piece: string) => {
      setCall((c) => {
        if (!c) return c;
        const so = c.talking === who ? (c.caption ?? '') : '';
        const caption = piece.startsWith(so) ? piece : so + piece;
        return { ...c, talking: who, caption };
      });
      clearTimeout(quiet);
      quiet = setTimeout(hush, 2500);
    };
    events.onmessage = (e) => {
      const event = JSON.parse(e.data);
      if (event.type === 'input_transcript.added') say('you', event.item.text);
      else if (event.type === 'output_transcript.added')
        say('voice', event.item.text);
      else if (event.type === 'turn.done') hush();
      else if (event.type === 'error') console.error('[voice]', event);
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    const sessionId = await session;
    if (current !== self) return;
    update({ sessionId });
    const answer = await request('voice.start', {
      id: sessionId,
      sdp: offer.sdp!,
    });
    callId = self.callId = answer.callId;
    if (current !== self) return void request('voice.stop', { callId });
    await pc.setRemoteDescription({ type: 'answer', sdp: answer.sdp });
  } catch (error) {
    end(errorText(error));
  }
}

/**
 * Adds photos to the call, such as one just taken. The voice can't see them,
 * so the server holds them for the next handoff, or sends them alone after a
 * few quiet seconds. The note stays until they reach the agent, so a photo
 * never looks handled while it still waits.
 */
export async function addPhotos(files: File[]) {
  const callId = current?.callId;
  if (!callId || !files.length) return;
  clearTimeout(noteTimer);
  photosOut += files.length;
  update({ photoNote: { text: sending() } });
  let note: CallState['photoNote'];
  try {
    const images = await Promise.all(files.map(toPromptImage));
    await request('voice.photos', { callId, images });
    note = {
      text: `${files.length === 1 ? 'Photo' : 'Photos'} sent to the agent`,
    };
  } catch (error) {
    note = {
      text: errorText(error),
      failed: true,
    };
  }
  // A call that ended has its photos sent by the server.
  if (current?.callId !== callId) return;
  photosOut -= files.length;
  // Another add still waits: its note stays.
  if (photosOut && !note.failed) note = { text: sending() };
  update({ photoNote: note });
  if (!photosOut)
    noteTimer = setTimeout(() => update({ photoNote: undefined }), 4000);
}
let noteTimer: ReturnType<typeof setTimeout> | undefined;
// Photos added to this call that haven't reached the agent yet.
let photosOut = 0;
function sending() {
  return `Sending ${photosOut === 1 ? 'the photo' : `${photosOut} photos`} to the agent…`;
}

/** Hangs up, or dismisses a failed call. */
export function endCall() {
  if (current) current.end();
  else setCall(undefined);
}

export function toggleMute() {
  const muted = !call()?.muted;
  current?.mic?.getAudioTracks().forEach((t) => (t.enabled = !muted));
  update({ muted });
}
