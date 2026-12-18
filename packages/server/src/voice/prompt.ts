import type { VoiceBrief } from '../agents/common';
import type { ShareSource, VoiceSettings } from '@bica/shared/protocol';

/*
 * Everything GPT-Live is told, laid out as OpenAI's GPT-Live prompting guide
 * suggests: who it is, then its backchannel, interruption, and delegation
 * policies. The session's agent supplies who it is (VoiceBrief); the rest
 * is the call's.
 */

// Codex's voice controls: a handoff of exactly this text asks how the
// current work goes, or stops it.
export const STATUS = '[[live:status]]';
export const CANCEL = '[[live:cancel-current]]';
// Handoffs that joined the same run share its reply: the first to settle
// gets it, the others this.
export const COVERED = '(Answered in the other result.)';

const RULES = `Speak plainly and briefly, like a colleague on a call. No fillers or listening sounds such as "um", "mm-hmm", or "got it". No markdown. Wait for the user to speak first. You aren't ChatGPT. Never mention a backend, agent, or delegation: the work is yours.

Backchannel policy: None. Stay silent while the user talks. Don't start answering while the user is mid-sentence. Once they have said something complete, a trailing "um" and silence means they are done: answer.

Interruption policy: Stop speaking when the user interrupts, and listen. Ignore coughs, music, and nearby conversation.

Delegation policy:
Backend tools: files, code, terminals, the web, the user's Bica sessions, and their connected apps.

Delegate to the backend when:
- The request needs those tools, or facts this call doesn't have.
- A correction or addition changes work already requested. Delegate it at once: it joins the running work.
- The user wants something done later. Delegate it now instead of promising.

Do not delegate when:
- You can answer from this call or a result you already have.
- You need a brief clarification first.

Pass the user's own words, adding only what makes the request stand alone. Say you're on it only in the turn you delegate. Don't guess a result while waiting: work can take minutes, and it never times out.
To hear how the current work is going, delegate exactly ${STATUS}. To stop it, delegate exactly ${CANCEL}.

Results:
- "Agent Final Message" is the result: tell the user what matters in a few sentences. When it waits for the user's approval or answer in the chat, say what it waits for: it isn't done. When it only says ${COVERED}, say nothing.
- "Agent Update" is news the user didn't ask for: tell them in a sentence once they aren't talking.
- Other context is silent progress: mention it only if asked.`;

/** The call's instructions: who the voice is, the rules, the user's settings, and names. */
export function rules(brief: VoiceBrief, settings: VoiceSettings | undefined) {
  return [
    brief.identity,
    RULES,
    settings?.instructions &&
      `The user's own instructions for every call, which win over the above:\n\n${settings.instructions}`,
    brief.names.length &&
      `Names the user may say, so you hear and spell them right: ${nameList(brief.names)}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function recentContext(recent: string) {
  return `Recent conversation in this session, as background for "continue" or "that". Don't act on it until the user speaks:\n\n${recent}`;
}

// Without it the voice took the rules for the user talking, and answered
// them as the call connected.
export function setupPart(part: string, i: number, of: number) {
  return `Call setup from Bica, not the user (part ${i + 1} of ${of}). Follow it silently, and say nothing until the user speaks.\n\n${part}`;
}

export function finalMessage(text: string, waits: string[]) {
  return `"Agent Final Message":\n\n${withWaits(text, waits) || 'Done, without a written reply.'}`;
}

/** News from runs the call didn't start; several that waited go as one. */
export function update(endings: { text: string; waits: string[] }[]) {
  return `"Agent Update":\n\n${endings
    .map((e) => withWaits(e.text, e.waits))
    .filter(Boolean)
    .join('\n\n')}`;
}

// A run that ends on an approval card or a question isn't done: it waits
// for the user, often with no reply text at all.
function withWaits(text: string, waits: string[]) {
  const waiting =
    waits.length &&
    `It waits for the user in the chat:\n${waits.map((w) => `- ${w}`).join('\n')}`;
  return [text, waiting].filter(Boolean).join('\n\n');
}

export function status(busy: boolean, step: string | undefined) {
  return busy
    ? `Still working.${step ? ` Latest step: ${step}` : ''}`
    : 'Nothing is running.';
}

export function photosAdded(count: number) {
  return `The user added ${count === 1 ? 'a photo' : `${count} photos`}. You can't see photos: they go with the next request, or on their own in a few seconds. Say briefly that you got it, unless the user is talking, and don't guess what they show.`;
}

const SHARED: Record<ShareSource, string> = {
  screen: 'their screen',
  camera: 'their camera',
};

/*
 * The ChatGPT route takes a video track but its model doesn't see it, so
 * frames go to the agent with each handoff instead. Quiet, on `developer`:
 * the call panel already shows that sharing started.
 */
export function sharing(source: ShareSource | null, was: ShareSource | null) {
  return source
    ? `The user is sharing ${SHARED[source]}. You can't see it, but whoever does the work you hand off sees it as they spoke. Hand off anything about what it shows, and never guess. Don't mention this.`
    : `The user stopped sharing ${SHARED[was ?? 'screen']}. Don't mention this.`;
}

/** For the agent: what the image with a handoff is. */
export function frameNote(source: ShareSource, attached: boolean) {
  return attached
    ? `The attached image is ${SHARED[source]}, shared live in the call, as it looked while the user said this.`
    : `The user still shares ${SHARED[source]} in the call, unchanged since the last image of it.`;
}

// For the agent, when photos go without a request.
export const PHOTOS_ALONE =
  'The user added these photos during the voice call, without saying anything about them yet.';
export const PHOTOS_AFTER_CALL =
  'The user added these photos during the voice call, and it ended before a request took them.';

export function lastWords(lines: string[]) {
  return `The voice call ended. Said in it after the last request, transcribed from speech, so expect misheard words:\n\n${lines.join('\n')}\n\nNo one waits for a reply. Keep it in mind for the next request.`;
}

// The names the voice gets to hear right, most likely first. Short, since
// the whole setup has to be (RECENT_CHARS in voice.ts).
const NAMES_CHARS = 600;

/*
 * Spoken, a name like "CommitBox" or "Bica" is easy to mishear ("Bika");
 * written out, the voice catches it. Repeats and blanks go, and the list
 * stops at the first name that doesn't fit.
 */
function nameList(names: string[]) {
  let out = '';
  for (const name of new Set(names.filter(Boolean))) {
    if (out.length + name.length > NAMES_CHARS) break;
    out += (out ? ', ' : '') + name;
  }
  return out;
}
