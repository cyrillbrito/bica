import type { VoiceLine } from '@bica/shared/transcript';

// What was said since the last handoff, newest kept.
const CALL_WORDS_CHARS = 4000;
// How long without a new piece of the user's transcript counts as them having
// stopped. A closed turn isn't enough: people pause and go on.
const QUIET_MS = 3000;
// The same while GPT-Live keeps their turn open, as it can for minutes after
// a trailing "um": a result held until then reads as the call hanging.
const OPEN_TURN_MS = 10_000;
// Sound that never stops, such as a TV, mustn't hold a result all call.
const HOLD_MS = 30_000;

/**
 * What was said in a call. Each line goes to the transcript once its turn is
 * done, and to the agent with the next handoff. Lines arrive in pieces, or
 * whole so far, until the turn is done.
 */
export function heard(save: (line: VoiceLine) => void) {
  const turns = {
    you: { text: '', at: 0, heard: 0 },
    voice: { text: '', at: 0, heard: 0 },
  };
  // What was said since the last handoff, for the agent.
  const said: string[] = [];
  // The start of the user's unfinished line that a handoff already carried.
  let carried = '';

  const talking = () =>
    Date.now() - turns.you.heard < (turns.you.text ? OPEN_TURN_MS : QUIET_MS);

  return {
    talking,

    /** Resolves once the user isn't talking, so a result isn't spoken over them. */
    async quiet(open: () => boolean) {
      const until = Date.now() + HOLD_MS;
      while (talking() && open() && Date.now() < until) await Bun.sleep(250);
    },

    /**
     * The browser's mic hears the user. Their transcript lags their voice by
     * a second or more, so this is the earliest sign of them talking.
     */
    heardMic() {
      turns.you.heard = Date.now();
    },

    piece(who: VoiceLine['who'], piece: string) {
      const turn = turns[who];
      if (!turn.text) turn.at = Date.now();
      turn.heard = Date.now();
      turn.text = piece.startsWith(turn.text) ? piece : turn.text + piece;
    },

    /** Ends a turn, with its whole transcript when GPT-Live gives it. */
    done(who: VoiceLine['who'], transcript?: string) {
      const text = (transcript || turns[who].text).trim();
      const at = turns[who].at || Date.now();
      turns[who] = {
        text: '',
        at: 0,
        heard: who === 'you' ? turns.you.heard : 0,
      };
      if (!text) return;
      save({ who, text, at });
      const fresh =
        who === 'you' && carried && text.startsWith(carried)
          ? text.slice(carried.length).trim()
          : text;
      if (who === 'you') carried = '';
      if (fresh) said.push(`${who === 'you' ? 'User' : 'Voice'}: ${fresh}`);
    },

    /**
     * The lines since the last handoff, for the next one. The voice passes
     * the user's own words, so a last line that only repeats `request` is
     * left out.
     */
    take(request = '') {
      const lines = said.splice(0);
      carried = turns.you.text.trim();
      if (carried) lines.push(`User: ${carried}`);
      const last = lines.at(-1);
      if (last?.startsWith('User: ') && sameWords(last.slice(6), request))
        lines.pop();
      let length = lines.join('\n').length;
      while (lines.length > 1 && length > CALL_WORDS_CHARS)
        length -= lines.shift()!.length + 1;
      return lines;
    },
  };
}

function sameWords(a: string, b: string) {
  const words = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  return words(a) === words(b);
}
