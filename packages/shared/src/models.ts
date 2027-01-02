import { DEFAULT_MODELS } from './default-models';

/**
 * One key for a model wherever it comes from: `claude-opus-4-7` for
 * Anthropic's `claude-opus-4-7`, OpenRouter's `anthropic/claude-opus-4.7`,
 * and Bedrock's `us.anthropic.claude-opus-4-7`. The picker lists a model
 * once by it, and a session that loses its provider moves to another with
 * the same key. Batch variants keep their suffix, so they stay apart.
 */
export function sameModelKey(id: string) {
  const name = id.slice(id.lastIndexOf('/') + 1);
  // Bedrock's own ids add a region, the vendor, and an API version.
  const bedrock = name.match(
    /^(?:(?:us|eu|au|jp|apac|global)\.)?anthropic\.(.+?)(?:-v\d+(?::\d+)?)?$/,
  );
  return (bedrock?.[1] ?? name)
    .replace(/-\d{8}$/, '')
    .replaceAll('.', '-')
    .toLowerCase();
}

/** The user's own changes to which models are on, by `provider/modelId`. */
export type ModelSwitches = Record<string, boolean>;

/** Whether the pickers offer a model, a `provider/modelId`, before any change. */
export function onByDefault(key: string) {
  const slash = key.indexOf('/');
  const on = DEFAULT_MODELS[key.slice(0, slash)]?.on;
  return !on || on.includes(key.slice(slash + 1));
}

/** Whether the pickers offer it now. */
export function isOn(key: string, switches: ModelSwitches) {
  return switches[key] ?? onByDefault(key);
}
