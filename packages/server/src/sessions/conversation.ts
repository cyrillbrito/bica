import {
  diffRevisions,
  type JsonValue,
  type Op,
} from '@earendil-works/chord/delta';
import type { ConversationId } from '@earendil-works/pi-durable';

import type { EntriesHeld, ModelCatalog } from '@bica/shared/protocol';
import { context, getHarness } from '../harness';
import {
  projector,
  stepDetail,
  type ProjectedView,
} from '@bica/shared/projection';
import type { PostedForms } from '@bica/shared/requests';
import { watchModels } from '../models/models';
import { activeView, readActive, WHOLE_HISTORY } from './active-view';
import { saveImage } from './attachments';
import { FormsDoc } from './session-doc';

/**
 * The conversation's view now, then the ops of every commit that changes it;
 * both slimmed by packages/shared/src/projection.ts. Pi's view carries only
 * its own documents, so the posted forms are added here.
 */
export async function watchConversation(
  id: string,
  sink: {
    snapshot: (view: ProjectedView | null, kept?: number) => void;
    changes: (ops: readonly Op[]) => void;
  },
  have?: EntriesHeld,
) {
  const conversationId = Number(id);
  const conversation = Number.isInteger(conversationId)
    ? await (
        await getHarness()
      ).conversation(conversationId as ConversationId, context)
    : undefined;
  if (!conversation) {
    sink.snapshot(null);
    return () => {};
  }
  let catalog: ModelCatalog | undefined;
  const unwatchModels = await watchModels((c) => (catalog = c));
  const projectView = projector(() => catalog, saveImage);
  const watch = await conversation.watch(context, WHOLE_HISTORY);
  const formsWatch = await watchForms(conversation.id);
  let latest = watch.value;
  let forms = formsWatch?.value as PostedForms | undefined;
  const project = () => {
    const view = projectView(activeView(latest));
    return Object.keys(forms?.forms ?? {}).length
      ? { ...view, docs: { ...view.docs, 'bica.forms': forms } }
      : view;
  };
  let sent = project();
  const kept = keptEntries(sent.entries, have);
  sink.snapshot(
    kept ? { ...sent, entries: sent.entries.slice(kept) } : sent,
    kept || undefined,
  );
  // The commit's own ops would carry what the projection leaves out, so the
  // browser gets the difference between two projections instead.
  const send = () => {
    try {
      const next = project();
      const ops = diffRevisions(
        sent as unknown as JsonValue,
        next as unknown as JsonValue,
      );
      sent = next;
      if (ops.length) sink.changes(ops);
    } catch (error) {
      console.error('[conversation]', error);
    }
  };
  watch.start(async (call) => {
    if (call.kind !== 'value') return;
    latest = call.value;
    send();
  });
  formsWatch?.start(async (call) => {
    if (call.kind !== 'value') return;
    forms = call.value as PostedForms | undefined;
    send();
  });
  return () => {
    unwatchModels();
    void watch.stop();
    void formsWatch?.stop();
  };
}

// Durable's document watches don't create the document, and one created
// later wouldn't reach this watch.
async function watchForms(id: ConversationId) {
  const harness = await getHarness();
  const watch = await harness.watchDoc(FormsDoc, id, context);
  if (watch) return watch;
  await harness.commit(async (tx) => {
    await tx.doc(FormsDoc, id);
  }, context);
  return harness.watchDoc(FormsDoc, id, context);
}

/** What an opened transcript row shows (packages/shared/src/projection.ts). */
export async function conversationDetail(id: string, key: string) {
  const conversation = await (
    await getHarness()
  ).conversation(Number(id) as ConversationId, context);
  if (!conversation) return null;
  return stepDetail(await readActive(conversation), key);
}

// Entries never change once saved, and the active ones run in id order from
// the head marker, so matching ids at both ends mean the browser's copy is
// the same prefix. A compaction moves the head, and the first id stops
// matching.
function keptEntries(
  entries: ProjectedView['entries'],
  have: EntriesHeld | undefined,
) {
  if (!have || have.count < 1 || have.count > entries.length) return 0;
  return entries[0]?.id === have.first &&
    entries[have.count - 1]?.id === have.last
    ? have.count
    : 0;
}
