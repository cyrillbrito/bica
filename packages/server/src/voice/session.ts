import {
  AgentDoc,
  LiveDoc,
  type ConversationId,
  type EntryId,
  type EntryRecord,
} from '@earendil-works/pi-durable';

import type { PromptImage } from '@bica/shared/protocol';
import {
  LastWordsEntry,
  VoiceEntry,
  withoutCallWords,
  type VoiceLine,
} from '@bica/shared/transcript';
import { getAgent } from '../agents/registry';
import { getBot } from '../bots/store';
import { context, getHarness } from '../harness';
import { VOICE_TITLE, retitle } from '../sessions/names';
import { submit } from '../sessions/prompts';
import { readSession, recentMessages, textOf } from '../sessions/read';
import { onRunEnd } from '../sessions/runs';
import { agentIdOf } from '../sessions/session-doc';
import { getConversation, sessionMeta } from '../sessions/store';

/** How a run ended: the reply that ends it, and what it waits on the user for. */
export type Ending = { answer?: EntryId; text: string; waits: string[] };

function lastMessage(entry: EntryRecord | undefined) {
  return entry?.model?.at(-1);
}

/**
 * What a voice call (packages/server/src/voice/voice.ts) does with its session: hand it
 * work, follow its runs, and keep what was said in the transcript.
 */
export async function voiceSession(sessionId: string) {
  const conversation = await getConversation(sessionId);
  const id: ConversationId = conversation.id;
  const harness = await getHarness();
  let named = false;

  const ending = async (entry: EntryRecord | undefined): Promise<Ending> => ({
    answer: entry?.id,
    text: textOf(lastMessage(entry)?.content ?? ''),
    waits: (await readSession(sessionId)).waits,
  });

  return {
    /**
     * Who the voice is and the names it should hear, from the session's
     * agent, which knows what its sessions are about (docs/agents.md).
     */
    async brief() {
      const [meta, agent] = await Promise.all([
        sessionMeta(id),
        harness.snapshot(AgentDoc, id, context),
      ]);
      return getAgent(agentIdOf(meta)).voice({
        cwd: agent?.cwd ?? '',
        bot: getBot(meta?.bot),
      });
    },
    busy: async () => !!(await harness.snapshot(LiveDoc, id, context))?.run,
    abort: () => conversation.abort(context),

    /**
     * The last prompts and replies, at most about `chars` long. Each is cut
     * short, so a long reply doesn't crowd out the ones before it.
     */
    async recent(chars: number) {
      const lines: string[] = [];
      let length = 0;
      for (const m of (await recentMessages(sessionId, 12)).toReversed()) {
        const text = withoutCallWords(m.text).slice(0, 400);
        if ((length += text.length) > chars) break;
        lines.unshift(`${m.from === 'prompt' ? 'User' : 'Agent'}: ${text}`);
      }
      return lines.join('\n\n');
    },

    /** The text of each turn that called tools while a run works. */
    onProgress(listener: (text: string) => void) {
      // An entry can be committed again, e.g. when its thinking folds.
      const seen = new Set<EntryId>();
      const observation = harness.observeCommits({
        advance: ({ changes }) => {
          for (const change of changes) {
            if (change.type !== 'entry' || change.value.conversationId !== id)
              continue;
            const message = lastMessage(change.value);
            if (
              message?.role !== 'assistant' ||
              message.stopReason !== 'toolUse'
            )
              continue;
            if (seen.has(change.value.id)) continue;
            seen.add(change.value.id);
            const text = textOf(message.content);
            if (text) listener(text);
          }
        },
        end: () => {},
      });
      return () => observation.detach();
    },

    /**
     * Each run of this session that ends with a reply or a request. Errors
     * and aborts are left out: the handoff they cut short says it stopped.
     */
    onRunEnd(listener: (ending: Ending) => void) {
      return onRunEnd(async (ended) => {
        if (ended !== id) return;
        const page = await conversation.entries({}, 10, undefined, context);
        const last = page.items.find(
          (e) => lastMessage(e)?.role === 'assistant',
        );
        const stop = lastMessage(last);
        if (stop?.role !== 'assistant') return;
        if (stop.stopReason === 'stop' || stop.stopReason === 'toolUse')
          listener(await ending(last));
      });
    },

    /**
     * Sends a handoff and resolves with how the run ended. While a run
     * works, the handoff joins it, as Codex's voice does, so a correction
     * lands before the outdated work is done. A session started for the
     * call is named after what was first asked.
     */
    async ask(
      request: string,
      title = request,
      images: PromptImage[] = [],
    ): Promise<Ending> {
      if (!named) {
        named = true;
        void retitle(id, title, VOICE_TITLE);
      }
      const submission = await submit(
        sessionId,
        request,
        images,
        crypto.randomUUID(),
        'user',
        'steer',
      );
      const settled = await submission.wait(context);
      if (!settled.answer)
        return {
          text: `It stopped without an answer (${settled.reason}).`,
          waits: [],
        };
      const answer = settled.answer;
      return ending(await harness.commit((tx) => tx.entry(answer), context));
    },

    /** What was said, in the transcript but outside the agent's context. */
    save(line: VoiceLine) {
      conversation
        .submit(
          { type: 'write', entry: { kind: VoiceEntry.kind, data: line } },
          context,
        )
        .catch((error) => console.error('[voice] transcript', error));
    },

    /**
     * The call's last words, for the agent to read with the next prompt.
     * Saving them starts no run, as Codex keeps a call's tail
     * (openai/codex#50531): a run per hang-up mostly answers "thanks, bye".
     */
    saveLastWords(text: string) {
      conversation
        .submit(
          {
            type: 'write',
            entry: {
              kind: LastWordsEntry.kind,
              model: [{ role: 'user', content: text, timestamp: Date.now() }],
            },
          },
          context,
        )
        .catch((error) => console.error('[voice] last words', error));
    },
  };
}
