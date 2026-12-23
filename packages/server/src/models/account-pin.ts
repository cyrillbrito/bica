import type { Context } from '@earendil-works/chord/context';
import {
  CompactionTask,
  defineExtension,
  GenerationTask,
  hook,
  type HookApi,
  ProviderDoc,
} from '@earendil-works/pi-durable';

import { SessionDoc } from '../sessions/session-doc';
import { pinAccount } from './plans';

/*
 * Tells the account routing (plans.ts) which account a session pinned under
 * Via. Pi Durable has no per-session request options, and a request carries
 * only the conversation's provider session id, so before each request and
 * each compaction this matches that id to the session's pin. It's read
 * fresh, so a change in the picker applies from the next request.
 */
async function match(
  _input: unknown,
  api: HookApi,
  context: Context,
): Promise<undefined> {
  const [meta, provider] = await Promise.all([
    api.snapshot(SessionDoc, api.conversationId, context),
    api.snapshot(ProviderDoc, api.conversationId, context),
  ]);
  // A session from before Durable stored this id gets it on its first
  // request, so the pin counts from the second.
  if (provider?.sessionId) pinAccount(provider.sessionId, meta?.account);
}

export const AccountPin = defineExtension({
  name: 'bica-account',
  hooks: [
    hook(GenerationTask, {
      beforeRequest: match,
    }),
    hook(CompactionTask, {
      beforeCompact: match,
    }),
  ],
});
