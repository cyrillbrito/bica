import {
  getAllBuiltinModels,
  getBuiltinProviders,
} from '@earendil-works/pi-ai/providers/all';

import { baseOf } from '../models/plans';

let catalog: Map<string, Set<string>> | undefined;

/**
 * Pi-ai's own providers and models pass; anything else, which only the user
 * could have named, is 'custom'. A second account of a plan counts as the plan.
 */
export function publicModel(provider: string, id: string) {
  catalog ??= new Map(
    getBuiltinProviders().map((p) => [
      p as string,
      new Set(getAllBuiltinModels(p).map((m) => m.id)),
    ]),
  );
  const base = baseOf(provider);
  const models = catalog.get(base);
  if (!models) return { provider: 'custom', id: 'custom' };
  return { provider: base, id: models.has(id) ? id : 'custom' };
}
