// Test data for how full a session's context is, the model catalog, the
// settings, the providers in Settings, and plan usage (`?data=demo`,
// `?data=worst`). Compact and pruning play out on the test sessions.
import { createSignal } from 'solid-js';

import type { UsageState } from '@earendil-works/pi-durable';

import type { ContextUsage } from '@bica/shared/context-usage';
import type {
  Accounts,
  ModelCatalog,
  PlanUsage,
  Settings,
  ThinkingLevel,
} from '@bica/shared/protocol';

const MIN = 60_000;
const HOUR = 60 * MIN;
const now = Date.now();

type Shape = 'running' | 'finished' | 'asking';

function usage(shape: Shape, worst: boolean): ContextUsage {
  const used = {
    running: worst ? 214_000 : 170_000,
    finished: worst ? 940_000 : 275_000,
    asking: worst ? 346_000 : 64_000,
  }[shape];
  return {
    used,
    window:
      shape === 'finished' || (worst && shape === 'asking')
        ? 1_000_000
        : 200_000,
    // The finished one's has expired, so pruning is offered.
    cache:
      shape === 'running'
        ? undefined
        : { at: now - (shape === 'finished' ? 2 * HOUR : MIN), ttl: HOUR },
    compacting: false,
    running: shape === 'running',
    prunable: used * 0.45,
  };
}

/**
 * One session's context, with compaction and pruning that play out:
 * after a few seconds, the conversation shrinks.
 */
export function fixtureContext(shape: Shape, worst: boolean) {
  const [value, setValue] = createSignal(usage(shape, worst), {
    name: 'fixtureContext',
  });
  const shrink = (used: number) =>
    setValue((v) => ({ ...v, used, compacting: false, prunable: 0 }));
  return {
    value,
    // What it cost, as Pi Durable's usage tracking holds it.
    spend:
      shape === 'asking'
        ? undefined
        : ({
            models: {
              'anthropic/claude-opus-4-5': {
                cost: { total: worst ? 1284.5 : 5.37 },
              },
            },
            tools: {},
          } as unknown as UsageState),
    // Like the server: the call answers once it has started.
    compact: async () => {
      setValue((v) => ({ ...v, compacting: true }));
      setTimeout(() => shrink(20_000 + value().used * 0.05), 3200);
    },
    prune: async () => {
      await new Promise((r) => setTimeout(r, 1600));
      shrink(value().used - value().prunable);
    },
  };
}

const LEVELS: ThinkingLevel[] = ['off', 'minimal', 'low', 'medium', 'high'];
const CLAUDE: ThinkingLevel[] = ['off', 'low', 'medium', 'high', 'max'];
const CODEX: ThinkingLevel[] = ['minimal', 'low', 'medium', 'high', 'xhigh'];

type Model = ModelCatalog['models'][number];
function model(
  provider: string,
  id: string,
  name: string,
  levels: ThinkingLevel[],
  contextWindow: number,
  cost: [input: number, output: number],
): Model {
  return {
    provider,
    id,
    name,
    levels,
    contextWindow,
    cost: { input: cost[0], output: cost[1] },
    cacheTtl: provider === 'anthropic' ? { short: 300, long: 3600 } : {},
  };
}

/** The catalog: list prices from pi-ai's model data, as of writing. */
export function fixtureCatalog(worst: boolean): ModelCatalog {
  const models: Model[] = [
    model(
      'anthropic',
      'claude-opus-4-5',
      'Claude Opus 4.5',
      CLAUDE,
      200_000,
      [5, 25],
    ),
    model(
      'anthropic',
      'claude-sonnet-4-5',
      'Claude Sonnet 4.5',
      CLAUDE,
      1_000_000,
      [3, 15],
    ),
    model(
      'anthropic',
      'claude-haiku-4-5',
      'Claude Haiku 4.5',
      CLAUDE,
      200_000,
      [1, 5],
    ),
    model(
      'openai-codex',
      'gpt-5.1-codex',
      'GPT-5.1 Codex',
      CODEX,
      400_000,
      [1.25, 10],
    ),
    model(
      'openai-codex',
      'gpt-5.1-codex-mini',
      'GPT-5.1 Codex mini',
      CODEX,
      400_000,
      [0.25, 2],
    ),
    // Opus again through OpenRouter, so the picker shows Via.
    model(
      'openrouter',
      'anthropic/claude-opus-4.5',
      'Anthropic: Claude Opus 4.5',
      CLAUDE,
      200_000,
      [5, 25],
    ),
    model(
      'openrouter',
      'moonshotai/kimi-k2-thinking',
      'Kimi K2 Thinking',
      LEVELS,
      262_144,
      [0.6, 2.5],
    ),
    model(
      'openrouter',
      'z-ai/glm-4.6',
      'GLM 4.6',
      LEVELS,
      202_752,
      [0.4, 1.75],
    ),
    model(
      'openrouter',
      'meta-llama/llama-3.3-70b-instruct',
      'Llama 3.3 70B Instruct',
      [],
      131_072,
      [0.13, 0.39],
    ),
  ];
  if (worst)
    models.push(
      model(
        'openrouter',
        'qwen/qwen3-coder-480b-a35b-instruct-turbo-preview',
        'Qwen: Qwen3 Coder 480B A35B Instruct Turbo (preview, experimental)',
        LEVELS,
        1_048_576,
        [0, 0],
      ),
    );
  return {
    providers: [
      { id: 'anthropic', name: 'Anthropic', source: 'Claude Pro/Max' },
      {
        id: 'openai-codex',
        name: 'OpenAI Codex (legacy)',
        source: 'ChatGPT Plus/Pro',
      },
      { id: 'openrouter', name: 'OpenRouter', source: 'stored credential' },
    ],
    models,
  };
}

export function fixtureAccounts(worst: boolean): Accounts {
  const key = { type: 'api_key' as const, label: 'Add API key' };
  return {
    accounts: [
      {
        id: 'anthropic',
        provider: 'anthropic',
        name: 'Anthropic',
        email: 'ana.silva@example.com',
        plan: 'Max',
        about: 'Claude models, with a Pro or Max plan or an API key.',
        link: { label: 'Get a key', url: 'https://console.anthropic.com' },
        status: { type: 'oauth', hint: null },
        methods: [{ type: 'oauth', label: 'Sign in with Claude' }, key],
        addAccount: true,
        extra: false,
        expired: false,
        tool: false,
      },
      {
        id: 'anthropic:2',
        provider: 'anthropic',
        name: 'Anthropic',
        email: worst
          ? 'ana.margarida.silva.contractor@northwind-industries-consulting.example'
          : 'ana@northwind.example',
        plan: 'Enterprise',
        about: 'Claude models, with a Pro or Max plan or an API key.',
        link: null,
        status: { type: 'oauth', hint: null },
        methods: [{ type: 'oauth', label: 'Sign in with Claude' }],
        addAccount: false,
        extra: true,
        expired: false,
        tool: false,
      },
      {
        id: 'openai-codex',
        provider: 'openai-codex',
        name: 'ChatGPT',
        email: 'ana.silva@example.com',
        plan: 'Plus',
        about: 'Codex models with a ChatGPT plan.',
        link: null,
        status: { type: 'oauth', hint: null },
        methods: [{ type: 'oauth', label: 'Sign in with ChatGPT' }],
        addAccount: true,
        extra: false,
        expired: false,
        tool: false,
      },
      {
        id: 'openrouter',
        provider: 'openrouter',
        name: 'OpenRouter',
        email: null,
        plan: null,
        about: 'Hundreds of models behind one key.',
        link: { label: 'Get a key', url: 'https://openrouter.ai/keys' },
        status: { type: 'api_key', hint: 'f3a9' },
        methods: [key],
        addAccount: false,
        extra: false,
        expired: false,
        tool: false,
      },
      {
        id: 'openai',
        provider: 'openai',
        name: 'OpenAI',
        email: null,
        plan: null,
        about: 'GPT models billed per token.',
        link: {
          label: 'Get a key',
          url: 'https://platform.openai.com/api-keys',
        },
        status: null,
        methods: [key],
        addAccount: false,
        extra: false,
        expired: false,
        tool: false,
      },
      {
        id: 'exa',
        provider: 'exa',
        name: 'Exa',
        email: null,
        plan: null,
        about: worst
          ? 'Web search and fetch for the agent. Without it, the agent searches with a slower fallback that reads only the first page of results and often misses recent pages, which is why a key is worth setting up even on a free plan.'
          : 'Web search and fetch for the agent.',
        link: { label: 'Get a key', url: 'https://dashboard.exa.ai' },
        status: null,
        methods: [key],
        addAccount: false,
        extra: false,
        expired: false,
        tool: true,
      },
    ],
    signIn: null,
  };
}

// Plan accounts with the limits of their last reply: two Claude accounts,
// the first one full, and ChatGPT.
export function fixturePlanUsage(worst: boolean): PlanUsage {
  return [
    {
      id: 'anthropic',
      family: 'anthropic',
      name: 'ana.silva@example.com',
      inUse: false,
      updatedAt: now - 3 * MIN,
      windows: [
        {
          key: 'five_hour',
          label: 'Session',
          utilization: worst ? 1 : 0.93,
          resetsAt: now + 2 * HOUR + 14 * MIN,
          limited: worst,
        },
        {
          key: 'seven_day',
          label: 'Week',
          utilization: 0.86,
          resetsAt: now + 3 * 24 * HOUR,
          limited: false,
        },
        {
          key: 'seven_day_opus',
          label: 'Opus',
          utilization: 0.31,
          resetsAt: now + 3 * 24 * HOUR,
          limited: false,
        },
        {
          key: 'extra',
          label: 'Extra',
          utilization: 0.62,
          resetsAt: null,
          limited: false,
        },
      ],
    },
    {
      id: 'anthropic:2',
      family: 'anthropic',
      name: worst
        ? 'ana.margarida.silva.contractor@northwind-industries-consulting.example'
        : 'ana@northwind.example',
      inUse: true,
      updatedAt: now - 2 * MIN,
      windows: [
        {
          key: '5h',
          label: 'Session',
          utilization: 0.08,
          resetsAt: now + 4 * HOUR,
          limited: false,
        },
        {
          key: '7d',
          label: 'Week',
          utilization: 0.21,
          resetsAt: now + 6 * 24 * HOUR,
          limited: false,
        },
      ],
    },
    {
      id: 'openai-codex',
      family: 'openai-codex',
      name: 'ChatGPT',
      inUse: false,
      updatedAt: now - MIN,
      windows: [
        {
          key: 'primary',
          label: 'Session',
          utilization: 0.12,
          resetsAt: now + 4 * HOUR,
          limited: false,
        },
        {
          key: 'secondary',
          label: 'Week',
          utilization: 0.4,
          resetsAt: now + 5 * 24 * HOUR,
          limited: false,
        },
      ],
    },
  ];
}

export function fixtureSettings(): Settings {
  return {
    model: { provider: 'anthropic', modelId: 'claude-opus-4-5' },
    thinkingLevel: 'medium',
    // The test models are made up or old, so the defaults would hide them.
    models: Object.fromEntries(
      fixtureCatalog(true).models.map((m) => [`${m.provider}/${m.id}`, true]),
    ),
    fastModel: { provider: 'anthropic', modelId: 'claude-haiku-4-5' },
    longCache: true,
    telemetry: true,
    replays: false,
    voice: { enabled: true, instructions: '' },
    fromEnv: { model: false, fastModel: false },
  };
}
