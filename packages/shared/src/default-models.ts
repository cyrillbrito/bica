/*
 * The models Bica offers by default, and the one new sessions start with.
 * Edit this file when a release brings new ones (docs/models.md#the-default-models).
 *
 * `on` is what the pickers offer until the user turns others on or off in
 * Settings → Models, which lists them all. Without it, or for a provider that
 * isn't here, every model is on. `start` is the default model when it's the
 * first provider connected; without it, that is the provider's first model.
 */
export const DEFAULT_MODELS: Record<string, { start?: string; on?: string[] }> =
  {
    anthropic: {
      start: 'claude-opus-5-6',
      on: [
        'claude-fable-5-2',
        'claude-haiku-5-5',
        'claude-opus-5-6',
        'claude-sonnet-5-6',
      ],
    },
    // A ChatGPT plan, through the older sign-in.
    'openai-codex': {
      start: 'gpt-6.2-sol',
      on: ['gpt-6-luna', 'gpt-6.1-terra', 'gpt-6.2-sol', 'gpt-6.3-astra'],
    },
    openai: {
      start: 'gpt-6.2-sol',
      on: ['gpt-6-luna', 'gpt-6.1-terra', 'gpt-6.2-sol', 'gpt-6.3-astra'],
    },
    google: {
      start: 'gemini-4-argon',
      on: [
        'gemini-3.5-flash-lite',
        'gemini-4-argon',
        'gemini-4-carbon',
        'gemini-4-hydrogen',
        'gemini-4-neon',
      ],
    },
    openrouter: {
      start: 'moonshotai/kimi-k2.7-code',
      on: [
        'anthropic/claude-fable-5.2',
        'anthropic/claude-haiku-5.5',
        'anthropic/claude-opus-5.6',
        'anthropic/claude-sonnet-5.6',
        'deepseek/deepseek-v4-pro-0813',
        'deepseek/deepseek-v4.1-flash-1214',
        'google/gemini-4-argon',
        'google/gemini-4-hydrogen',
        'minimax/minimax-m4',
        'mistralai/mistral-large-4-0',
        'moonshotai/kimi-k2.7-code',
        'moonshotai/kimi-k3.1-pro',
        'openai/gpt-6-luna',
        'openai/gpt-6.1-terra',
        'openai/gpt-6.2-sol',
        'openai/gpt-6.3-astra',
        'qwen/qwen4-max',
        'x-ai/grok-4.7',
        'z-ai/glm-5.4',
      ],
    },
    'github-copilot': { start: 'gpt-6.1-sol' },
    xai: { start: 'grok-4.7' },
    'kimi-coding': { start: 'kimi-for-coding' },
    mistral: { start: 'mistral-medium-latest' },
    deepseek: { start: 'deepseek-v4-pro' },
  };

/** What new sessions start with until a default is picked or worked out. */
export const DEFAULT_MODEL = {
  provider: 'anthropic',
  modelId: DEFAULT_MODELS.anthropic!.start!,
};

/** A bot's own model: smart enough to turn dictation into good briefs at low effort. */
export const BOT_MODEL = {
  provider: 'anthropic',
  modelId: 'claude-sonnet-5-6',
};
