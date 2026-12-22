import type { ModelChoice } from '@bica/shared/protocol';
import { defaultChoice } from '../models/models';
import { checkChoice, knownChoice, reachable } from '../models/registry';
import type { Agent } from './common';

/**
 * The model a session of `agent` starts on: `preferred`, such as a setting,
 * else the agent's own model, the first a sign-in reaches; else the default
 * model, at the agent's effort.
 */
export async function agentChoice(
  agent: Agent,
  preferred?: ModelChoice | null,
): Promise<ModelChoice> {
  const own = agent.model && {
    model: agent.model,
    thinkingLevel: agent.effort ?? 'medium',
  };
  for (const c of [preferred, own])
    if (c && (await reachable(c.model))) return checkChoice(c);
  const base = await defaultChoice();
  // Unchecked unless the agent sets its effort: an unknown saved model shows
  // in Settings instead of failing here.
  return agent.effort
    ? knownChoice({ ...base, thinkingLevel: agent.effort })
    : base;
}
