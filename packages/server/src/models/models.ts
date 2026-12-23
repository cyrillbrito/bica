import { getSupportedThinkingLevels } from '@earendil-works/pi-ai';

import type {
  ModelCatalog,
  ModelChoice,
  ThinkingLevel,
} from '@bica/shared/protocol';
import { nameOf } from './account-info';
import { providerRank } from './plans';
import { models } from './registry';
import { live } from '../live';
import { settings } from '../settings';

// The providers put first come first, so the picker lists a model several
// offer under the first of them (docs/models.md#the-picker).
export function inProviderOrder<T extends { provider: string }>(
  list: readonly T[],
) {
  return list.toSorted(
    (a, b) => providerRank(a.provider) - providerRank(b.provider),
  );
}

export async function getCatalog(): Promise<ModelCatalog> {
  const providers = (
    await Promise.all(
      models.getProviders().map(async (p) => {
        const auth = await models.checkAuth(p.id).catch(() => undefined);
        return (
          auth && { id: p.id, name: nameOf(p.id), source: auth.source ?? null }
        );
      }),
    )
  )
    .filter((p) => !!p)
    .toSorted((a, b) => providerRank(a.id) - providerRank(b.id));
  const available = inProviderOrder(await models.getAvailable());
  return {
    providers,
    models: available.map((m) => ({
      provider: m.provider,
      id: m.id,
      name: m.name,
      levels: getSupportedThinkingLevels(m) as ThinkingLevel[],
      contextWindow: m.contextWindow,
      cost: { input: m.cost.input, output: m.cost.output },
      cacheTtl: { ...m.promptCache },
    })),
  };
}

const catalog = live(getCatalog);

export const watchModels = catalog.watch;
export const refreshModels = catalog.refresh;

export async function defaultChoice(): Promise<ModelChoice> {
  const { model, thinkingLevel } = settings();
  return { model, thinkingLevel };
}
