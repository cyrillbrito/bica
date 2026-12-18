import { createSignal } from 'solid-js';

import { request, useTopicWhenReady } from '../socket/socket';
import { base64, toPromptImage } from '../sessions/images';
import { errorText } from '../ui/errors';
import { toast } from '@bica/ui/toast/Toast';
import type { Message } from '@bica/shared/transcript';
import type { ShareSource } from '@bica/shared/protocol';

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
  // `ended`: the server hung up, and `error` says why until it's closed.
  phase: 'connecting' | 'live' | 'error' | 'ended';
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
  // The screen or camera shared, for its preview.
  sharing?: MediaStream;
};

/** Over and showing why, until closed: failed, or hung up by the server. */
export function callOver(c: CallState) {
  return c.phase === 'error' || c.phase === 'ended';
}

// A real mic always picks up some noise; a dead track reads exactly zero.
const DEAD_RMS = 1e-5;
const DEAD_MS = 4000;
// A mic louder than this and than the voice's echo is the user talking, as
// oh-my-pi's live mode decides. Told a second before their transcript
// arrives, the server holds news for a quiet moment sooner.
const TALK_RMS = 0.03;
const ECHO_RATIO = 0.65;
const TALK_EVERY_MS = 1000;
// Frames of a shared screen go to the agent with handoffs: big enough to
// read its text, taken at most this often while the user talks, and only
// when the picture changed.
const FRAME_SIDE = 1600;
const FRAME_EVERY_MS = 3000;
const SAME_PICTURE = 3;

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
  return !!c && !callOver(c);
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

type Shared = {
  source: ShareSource;
  stream: MediaStream;
  video: HTMLVideoElement;
  // When the last frame was taken, and a tiny copy of the last one sent.
  at: number;
  sent?: Uint8ClampedArray;
};

let current:
  | {
      end: () => void;
      mic?: MediaStream;
      callId?: string;
      level: (who: Who) => number;
      shared?: Shared;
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
  const end = (error?: string, phase: 'error' | 'ended' = 'error') => {
    if (current !== self) return;
    current = undefined;
    clearInterval(watch);
    clearInterval(listen);
    pc.close();
    self.mic?.getTracks().forEach((t) => t.stop());
    self.shared?.stream.getTracks().forEach((t) => t.stop());
    audio.srcObject = null;
    void meters.close();
    if (callId) void request('voice.stop', { callId });
    setCall(
      error
        ? (c) => c && { ...c, phase, error, sharing: undefined }
        : undefined,
    );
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
      // What the user talks about is on screen now.
      if (self.shared && Date.now() - self.shared.at > FRAME_EVERY_MS)
        void sendFrame(self.shared, callId);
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
    // The call's channel closes within seconds of OpenAI ending the call,
    // long before the connection fails. The server says why it ended, if
    // it did; otherwise the call dropped.
    events.onclose = () => {
      if (current !== self || !callId) return;
      const id = callId;
      callId = undefined;
      void request('voice.stop', { callId: id, dropped: true })
        .catch(() => null)
        .then((why) => end(why ?? 'The call ended', 'ended'));
    };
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

/**
 * Shares the screen, or on a phone the camera. The voice can't see it on
 * the ChatGPT route, so frames go to the agent with each handoff.
 */
export async function startShare(source: ShareSource) {
  const self = current;
  if (!self?.callId) return;
  let stream: MediaStream;
  try {
    stream =
      source === 'screen'
        ? await navigator.mediaDevices.getDisplayMedia({
            video: { frameRate: 5 },
            audio: false,
          })
        : await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' },
          });
  } catch (error) {
    // Cancelled in the browser's picker.
    if (error instanceof DOMException && error.name === 'NotAllowedError')
      return;
    return void toast.error(errorText(error));
  }
  const callId = self.callId;
  if (current !== self || !callId)
    return stream.getTracks().forEach((t) => t.stop());
  self.shared?.stream.getTracks().forEach((t) => t.stop());
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  const shared: Shared = { source, stream, video, at: 0 };
  self.shared = shared;
  // Stopped from the browser's own bar, or the camera went away.
  stream.getVideoTracks()[0]?.addEventListener('ended', () => {
    if (self.shared === shared) stopShare();
  });
  update({ sharing: stream });
  void request('voice.share', { callId, source }).catch(() => {});
  await video.play().catch(() => {});
  void sendFrame(shared, callId);
}

export function stopShare() {
  const self = current;
  const shared = self?.shared;
  if (!self || !shared) return;
  self.shared = undefined;
  shared.stream.getTracks().forEach((t) => t.stop());
  shared.video.srcObject = null;
  update({ sharing: undefined });
  if (self.callId)
    void request('voice.share', { callId: self.callId, source: null }).catch(
      () => {},
    );
}

/**
 * The screen where a browser can share one; on a phone, the camera, since
 * its browsers can't share the screen and it's what's in front of you.
 */
export function shareSource(): ShareSource {
  const screen =
    !!navigator.mediaDevices?.getDisplayMedia &&
    !matchMedia('(pointer: coarse)').matches;
  return screen ? 'screen' : 'camera';
}

async function sendFrame(shared: Shared, callId: string) {
  shared.at = Date.now();
  const { video } = shared;
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h) return;
  // A copy small enough to compare says whether the picture changed.
  const tiny = new OffscreenCanvas(32, 18).getContext('2d', {
    willReadFrequently: true,
  })!;
  tiny.drawImage(video, 0, 0, 32, 18);
  const pixels = tiny.getImageData(0, 0, 32, 18).data;
  if (shared.sent && difference(shared.sent, pixels) < SAME_PICTURE) return;
  shared.sent = pixels;
  const scale = Math.min(1, FRAME_SIDE / Math.max(w, h));
  const canvas = new OffscreenCanvas(
    Math.round(w * scale),
    Math.round(h * scale),
  );
  canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
  const blob = await canvas.convertToBlob({
    type: 'image/jpeg',
    quality: 0.8,
  });
  const frame = { mimeType: 'image/jpeg', data: await base64(blob) };
  // Stopped meanwhile: a frame now would start sharing again on the server.
  if (current?.shared !== shared) return;
  void request('voice.share', {
    callId,
    source: shared.source,
    frame,
  }).catch(() => {});
}

// Mean difference per channel, 0 to 255.
function difference(a: Uint8ClampedArray, b: Uint8ClampedArray) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i]! - b[i]!);
  return sum / a.length;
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
