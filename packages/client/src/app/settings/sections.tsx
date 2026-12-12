import type { JSX } from '@solidjs/web';
import { For, Show } from 'solid-js';

import {
  CpuIcon,
  Key2Icon,
  MoonClearIcon,
  PaletteIcon,
  PlugIcon,
  ServerIcon,
  type Icon,
} from '@bica/ui/icons/icons';
import Accounts, { WebAccess } from '../../models/Accounts';
import ConnectedApps from '../../connectors/ConnectedApps';
import McpServers from '../../mcp/McpServers';
import { Card, Setting, Toggle } from '../../ui/Card';
import Alert from '../../ui/Alert';
import { Button } from '../../ui/Button';
import Input from '../../ui/Input';
import ModelFavorites from '../../models/ModelFavorites';
import ModelPicker from '../../models/ModelPicker';
import ServerCard from '../ServerCard';
import { Segmented, segmentClass } from '../../ui/Segmented';
import {
  MODE_LABELS,
  MODES,
  mode as testMode,
  openWithTestData,
} from '../../fixtures';
import { useModels } from '../../models/models';
import { updateSettings, useSettings } from '../../settings';
import { motion, setMotion, type Motion } from '../../ui/motion';
import { setSoundOn, soundOn } from '../../ui/sound';
import { setTheme, theme, type Theme } from '../../ui/theme';
import { hideThinking, setHideThinking } from '../../sessions/thinking';
import { useTelemetry } from '../../telemetry/telemetry';
import { TELEMETRY_DOCS } from '@bica/shared/telemetry';
import type { TelemetryOff } from '@bica/shared/protocol';
import VoiceSettings from '../../voice/VoiceSettings';
import { useVoiceReady } from '../../voice/voice';

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

// Why telemetry is off when the switch can't turn it on.
const FORCED_OFF: Partial<Record<TelemetryOff, string>> = {
  'no-key': 'Off: this build of Bica has no PostHog key, so nothing is sent.',
  DO_NOT_TRACK: 'Off: the server runs with DO_NOT_TRACK set.',
  BICA_TELEMETRY: 'Off: the server runs with BICA_TELEMETRY=0.',
};

const MOTIONS: { value: Motion; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'full', label: 'Full' },
  { value: 'reduced', label: 'Reduced' },
];

function General() {
  const settings = useSettings();
  const telemetry = useTelemetry();
  const forcedOff = () => FORCED_OFF[telemetry()?.off ?? 'setting'];
  const voiceReady = useVoiceReady();
  return (
    <>
      <Card title="Appearance" footer="Saved on this device.">
        <Setting label="Theme" hint="System follows your device.">
          <Segmented>
            <For each={THEMES}>
              {(t) => (
                <button
                  class={segmentClass}
                  data-on={theme() === t.value ? '' : undefined}
                  aria-pressed={theme() === t.value ? 'true' : 'false'}
                  onClick={() => setTheme(t.value)}
                >
                  {t.label}
                </button>
              )}
            </For>
          </Segmented>
        </Setting>
        <Setting
          label="Motion"
          hint="System follows your device's reduce motion setting. Full animates here even when it's on."
        >
          <Segmented>
            <For each={MOTIONS}>
              {(m) => (
                <button
                  class={segmentClass}
                  data-on={motion() === m.value ? '' : undefined}
                  aria-pressed={motion() === m.value ? 'true' : 'false'}
                  onClick={() => setMotion(m.value)}
                >
                  {m.label}
                </button>
              )}
            </For>
          </Segmented>
        </Setting>
        <Toggle
          label="Hide thinking"
          hint="Leave the model's thinking out of transcripts. Tool calls still show."
          checked={hideThinking()}
          onChange={setHideThinking}
        />
        <Toggle
          label="Sounds"
          hint="A chime when a session finishes, a double tap when it asks you something, a low one when it fails."
          checked={soundOn()}
          onChange={setSoundOn}
        />
      </Card>
      <Show when={voiceReady()}>
        <VoiceSettings />
      </Show>
      <Card
        title="Telemetry"
        footer={
          <>
            <Show when={forcedOff()}>{(why) => <>{why()} </>}</Show>
            <a
              class="underline hover:text-fg"
              href={TELEMETRY_DOCS}
              target="_blank"
              rel="noreferrer"
            >
              What's sent, and what never is
            </a>
          </>
        }
      >
        <Toggle
          label="Usage data and errors"
          hint="Counts and timings of what you use in Bica, and its own crashes, to see what to fix and build next. Never your prompts, code, file names, or paths."
          checked={settings().telemetry && !forcedOff()}
          disabled={!!forcedOff()}
          onChange={(on) => void updateSettings({ telemetry: on })}
        />
        <Toggle
          label="Screen recordings"
          hint="Opt-in recordings of the app with every text, input, and image hidden, to see where it gets in the way. Only with usage data on."
          checked={settings().replays && settings().telemetry && !forcedOff()}
          disabled={!!forcedOff() || !settings().telemetry}
          onChange={(on) => void updateSettings({ replays: on })}
        />
      </Card>
    </>
  );
}

function Models() {
  const catalog = useModels();
  const settings = useSettings();
  const hasKey = () =>
    catalog().providers.some((p) => p.id === settings().model.provider);
  return (
    <>
      <Card title="Models">
        <Show when={!hasKey()}>
          <div class="p-2">
            <Alert>
              The default model's provider isn't connected. Add it under
              Providers or pick another model.
            </Alert>
          </div>
        </Show>
        <Setting
          label="New sessions"
          hint={
            <>
              The model and effort a session starts with.
              <Show when={settings().fromEnv.model}>
                {' '}
                Not picked yet: using <code>PI_MODEL</code> from the
                environment.
              </Show>
            </>
          }
        >
          <ModelPicker
            provider
            value={{
              model: settings().model,
              thinkingLevel: settings().thinkingLevel,
            }}
            onChange={(choice) => void updateSettings(choice)}
          />
        </Setting>
        <Setting
          label="Fast model"
          hint={
            <>
              A small, cheap model that titles sessions and drafts commit
              messages. Without one, titles are the prompt's first words.
              <Show when={settings().fromEnv.fastModel}>
                {' '}
                Using <code>PI_FAST_MODEL</code> from the environment.
              </Show>
            </>
          }
        >
          <ModelPicker
            provider
            effort={false}
            empty="None"
            value={
              settings().fastModel
                ? { model: settings().fastModel!, thinkingLevel: 'off' }
                : undefined
            }
            onChange={(c) => void updateSettings({ fastModel: c.model })}
          />
          <Show when={settings().fastModel}>
            <Button
              size="sm"
              onClick={() => void updateSettings({ fastModel: null })}
            >
              Clear
            </Button>
          </Show>
        </Setting>
        <Toggle
          label="Keep the cache for an hour"
          hint="The context stays cached through breaks of up to an hour instead of 5 minutes, so coming back doesn't resend it all. Cache writes cost 2x input instead of 1.25x. Some OpenAI models keep it 24 hours instead."
          checked={settings().longCache}
          onChange={(on) => void updateSettings({ longCache: on })}
        />
      </Card>
      <ModelFavorites />
    </>
  );
}

function Dreams() {
  const settings = useSettings();
  return (
    <Card title="Dreams">
      <Toggle
        label="Dream every night"
        hint={
          <>
            An agent goes back over the day's sessions. It proposes small
            changes to each project's instructions and to your own, to review on
            the Dreams page, and updates bots' memory files.
          </>
        }
        checked={settings().dreams}
        onChange={(on) => void updateSettings({ dreams: on })}
      />
      <Show when={settings().dreams}>
        <Setting
          label="Time"
          hint="When the night's dreams start, on this machine's clock. If it's asleep then, they start when it wakes."
        >
          <Input
            type="time"
            class="h-8 rounded-lg"
            value={settings().dreamTime}
            onChange={(e) => {
              const time = e.currentTarget.value;
              if (time) void updateSettings({ dreamTime: time });
            }}
            aria-label="Dream time"
            required
          />
        </Setting>
      </Show>
    </Card>
  );
}

function Server() {
  return (
    <>
      <ServerCard />
      <Show when={import.meta.env.DEV}>
        <Card
          title="Test data"
          description="Reopens Bica on made-up data, to see how screens hold up with long names, huge lists, or nothing at all. Real sessions are left alone, and commands aren't sent. Only in development, for this tab."
          bare={
            <div class="px-2 pb-2">
              <Segmented class="self-start">
                <For each={[undefined, ...MODES]}>
                  {(m) => (
                    <button
                      class={segmentClass}
                      data-on={testMode() === m ? '' : undefined}
                      aria-pressed={testMode() === m ? 'true' : 'false'}
                      onClick={() => openWithTestData(m)}
                    >
                      {m ? MODE_LABELS[m] : 'Off'}
                    </button>
                  )}
                </For>
              </Segmented>
            </div>
          }
        />
      </Show>
    </>
  );
}

export interface SettingsSection {
  id: string;
  label: string;
  hint: string;
  icon: Icon;
  content: () => JSX.Element;
}

// Today's single list, split so each part fits a screen. The ids are the
// URL's last segment: /settings/models.
export const SECTIONS: SettingsSection[] = [
  {
    id: 'general',
    label: 'General',
    hint: 'Theme, motion, sounds, voice, and telemetry.',
    icon: PaletteIcon,
    content: General,
  },
  {
    id: 'models',
    label: 'Models',
    hint: 'What new sessions run on, and the models you pick from.',
    icon: CpuIcon,
    content: Models,
  },
  {
    id: 'providers',
    label: 'Providers',
    hint: 'Plans you sign in to, API keys, and web access.',
    icon: Key2Icon,
    content: () => (
      <>
        <Accounts />
        <WebAccess />
      </>
    ),
  },
  {
    id: 'connections',
    label: 'Connections',
    hint: 'Apps and MCP servers the agent can use.',
    icon: PlugIcon,
    content: () => (
      <>
        <ConnectedApps />
        <McpServers />
      </>
    ),
  },
  {
    id: 'dreams',
    label: 'Dreams',
    hint: 'The nightly look back over your sessions.',
    icon: MoonClearIcon,
    content: Dreams,
  },
  {
    id: 'server',
    label: 'Server',
    hint: 'The machine Bica runs on, and how to reach it.',
    icon: ServerIcon,
    content: Server,
  },
];

// Links into the old single page used anchors such as #providers.
const OLD_ANCHORS: Record<string, string> = {
  connectors: 'connections',
  web: 'providers',
  telemetry: 'general',
  voice: 'general',
  mcp: 'connections',
  server: 'server',
};

export function sectionFromAnchor(hash: string) {
  const anchor = hash.slice(1);
  return OLD_ANCHORS[anchor] ?? sectionById(anchor)?.id;
}

export function sectionById(id: string | undefined) {
  return SECTIONS.find((s) => s.id === id);
}
