import {
  VOICES,
  type ModelChoice,
  type ModelRef,
  type Settings,
  type SettingsChange,
} from '@bica/shared/protocol';
import { DEFAULT_MODEL, DEFAULT_MODELS } from '@bica/shared/default-models';
import { onByDefault, type ModelSwitches } from '@bica/shared/models';
import { env } from './env';
import { live } from './live';
import { checkChoice, checkRef, knownChoice } from './models/registry';
import { jsonFile } from './storage';

// Bica's settings, the same on every device (docs/models.md for the model
// ones). Preferences of one device, like the theme, stay in its browser.
type Saved = SettingsChange & {
  enabled?: string[];
  // Connected first, without the default model: its own default fills in.
  firstProvider?: string;
};
const file = jsonFile<Saved>('settings.json', { initial: () => ({}) });

function parseRef(id: string): ModelRef | null {
  if (!id) return null;
  const [provider, ...rest] = id.split('/');
  return { provider: provider!, modelId: rest.join('/') };
}

/**
 * What the user turned on or off. Until they change one, a list saved before
 * there were defaults counts as turned on, so no pick is lost.
 */
function ownModels({ models, enabled = [] }: Saved): ModelSwitches {
  return models ?? Object.fromEntries(enabled.map((key) => [key, true]));
}

/** What new sessions start with until the user picks a model. */
function defaultModel({ firstProvider: provider }: Saved): ModelRef {
  const start = provider && DEFAULT_MODELS[provider]?.start;
  if (start) return { provider, modelId: start };
  return parseRef(env.PI_MODEL ?? '') ?? DEFAULT_MODEL;
}

/** New sessions start with this provider's default, until the user picks. */
export async function startWith(provider: string) {
  await file.update(async (next) => void (next.firstProvider = provider));
  await feed.refresh();
}

/** The saved settings, with the defaults filled in. */
export function settings(): Settings {
  const saved = file.read();
  const choice: ModelChoice = {
    model: saved.model ?? defaultModel(saved),
    thinkingLevel: saved.thinkingLevel ?? 'medium',
  };
  let checked = choice;
  try {
    checked = knownChoice(choice);
  } catch {
    // An unknown saved model stays visible; picking another fixes it.
  }
  return {
    ...checked,
    models: ownModels(saved),
    fastModel:
      saved.fastModel === undefined
        ? parseRef(env.PI_FAST_MODEL ?? '')
        : saved.fastModel,
    // Long by default, like Claude Code on a subscription: pauses of 5 to 60
    // minutes are rare, but each one rewrites the whole context.
    longCache: saved.longCache ?? true,
    telemetry: saved.telemetry ?? true,
    // Opt-in: a recording shows more than counts do, even with every text hidden.
    replays: saved.replays ?? false,
    voice: {
      enabled: saved.voice?.enabled ?? true,
      voice: saved.voice?.voice,
      instructions: saved.voice?.instructions ?? '',
    },
    fromEnv: {
      model: !saved.model,
      fastModel: saved.fastModel === undefined && !!env.PI_FAST_MODEL,
    },
  };
}

const feed = live(async () => settings());

export const watchSettings = feed.watch;

/** Checks and saves a change from the Settings page. */
export async function updateSettings(change: SettingsChange) {
  await file.update(async (next) => {
    if (change.model || change.thinkingLevel) {
      const current = settings();
      Object.assign(
        next,
        await checkChoice({
          model: change.model ?? current.model,
          thinkingLevel: change.thinkingLevel ?? current.thinkingLevel,
        }),
      );
    }
    if (change.models) {
      next.models = { ...ownModels(next), ...change.models };
      delete next.enabled;
      // Back as the defaults have it: an update may change it again.
      for (const [key, on] of Object.entries(change.models))
        if (on === onByDefault(key)) delete next.models[key];
    }
    if (change.fastModel !== undefined)
      next.fastModel = change.fastModel && (await checkRef(change.fastModel));
    if (change.longCache !== undefined) next.longCache = !!change.longCache;
    if (change.telemetry !== undefined) next.telemetry = !!change.telemetry;
    if (change.replays !== undefined) next.replays = !!change.replays;
    if (change.voice)
      next.voice = {
        enabled: !!change.voice.enabled,
        voice: VOICES.find((v) => v === change.voice?.voice),
        instructions: change.voice.instructions.trim().slice(0, 4000),
      };
  });
  await feed.refresh();
}
