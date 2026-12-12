import type { JSX } from '@solidjs/web';
import { useLocation } from '@solidjs/router';
import { For, Show, onSettled } from 'solid-js';

import Accounts, { WebAccess } from '../../models/Accounts';
import ConnectedApps from '../../connectors/ConnectedApps';
import McpServers from '../../mcp/McpServers';
import {
  SettingsCard,
  SettingsRow,
  SettingsToggle,
} from '@bica/ui/settings-card/SettingsCard';
import Alert from '../../ui/Alert';
import { Button } from '@bica/ui/button/Button';
import { Input } from '@bica/ui/input/Input';
import ModelFavorites from '../../models/ModelFavorites';
import ModelPicker from '../../models/ModelPicker';
import ServerCard from '../ServerCard';
import { paths } from '../../router';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@bica/ui/segmented-control/SegmentedControl';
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
import {
  AppearanceIcon,
  ConnectionIcon,
  ModelIcon,
  ProviderIcon,
  ServerIcon,
  type Icon,
} from '@bica/ui/icons/icons';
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
  const voiceReady = useVoiceReady();
  return (
    <>
      <SettingsCard title="Appearance" footer="Saved on this device.">
        <SettingsRow label="Theme" hint="System follows your device.">
          <SegmentedControl
            aria-label="Theme"
            value={theme()}
            onValueChange={(v) => v && setTheme(v)}
          >
            <For each={THEMES}>
              {(t) => (
                <SegmentedControlItem value={t.value}>
                  {t.label}
                </SegmentedControlItem>
              )}
            </For>
          </SegmentedControl>
        </SettingsRow>
        <SettingsRow
          label="Motion"
          hint="System follows your device's Reduce motion setting."
        >
          <SegmentedControl
            aria-label="Motion"
            value={motion()}
            onValueChange={(v) => v && setMotion(v)}
          >
            <For each={MOTIONS}>
              {(m) => (
                <SegmentedControlItem value={m.value}>
                  {m.label}
                </SegmentedControlItem>
              )}
            </For>
          </SegmentedControl>
        </SettingsRow>
        <SettingsToggle
          label="Hide thinking"
          hint="Leaves the model's thinking out of transcripts. Tool calls still show."
          checked={hideThinking()}
          onChange={setHideThinking}
        />
        <SettingsToggle
          label="Sounds"
          hint="Plays when a session finishes, asks you something, or fails."
          checked={soundOn()}
          onChange={setSoundOn}
        />
      </SettingsCard>
      <Show when={voiceReady()}>
        <Anchor id="voice">
          <VoiceSettings />
        </Anchor>
      </Show>
      <Anchor id="dreams">
        <Dreams />
      </Anchor>
      <Anchor id="telemetry">
        <Telemetry />
      </Anchor>
    </>
  );
}

function Telemetry() {
  const settings = useSettings();
  const telemetry = useTelemetry();
  const forcedOff = () => FORCED_OFF[telemetry()?.off ?? 'setting'];
  return (
    <>
      <SettingsCard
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
        <SettingsToggle
          label="Usage data and errors"
          hint="Counts of what you use, and Bica's own errors, to see what to fix next. Never your prompts, code, file names, or paths."
          checked={settings().telemetry && !forcedOff()}
          disabled={!!forcedOff()}
          onChange={(on) => void updateSettings({ telemetry: on })}
        />
        <SettingsToggle
          label="Screen recordings"
          hint="Recordings of the app with all text, inputs, and images hidden, to see where it gets in the way. Needs usage data on."
          checked={settings().replays && settings().telemetry && !forcedOff()}
          disabled={!!forcedOff() || !settings().telemetry}
          onChange={(on) => void updateSettings({ replays: on })}
        />
      </SettingsCard>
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
      <SettingsCard>
        <Show when={!hasKey()}>
          <div class="p-2">
            <Alert>
              The default model's provider isn't connected. Add it in{' '}
              <a class="underline" href={paths.settings('providers')()}>
                Providers
              </a>{' '}
              or pick another model.
            </Alert>
          </div>
        </Show>
        <SettingsRow
          label="Default model"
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
        </SettingsRow>
        <SettingsRow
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
              size="xs"
              variant="secondary"
              onClick={() => void updateSettings({ fastModel: null })}
            >
              Clear
            </Button>
          </Show>
        </SettingsRow>
        <SettingsToggle
          label="Keep the prompt cache for an hour"
          hint="Instead of 5 minutes, so a break doesn't resend the whole context. Writing the cache costs 2x input instead of 1.25x."
          checked={settings().longCache}
          onChange={(on) => void updateSettings({ longCache: on })}
        />
      </SettingsCard>
      <ModelFavorites />
    </>
  );
}

function Dreams() {
  const settings = useSettings();
  return (
    <SettingsCard title="Dreams">
      <SettingsToggle
        label="Dream every night"
        hint="An agent reads the day's sessions, proposes small changes to project instructions and your own for the Dreams page, and updates bots' memory."
        checked={settings().dreams}
        onChange={(on) => void updateSettings({ dreams: on })}
      />
      <Show when={settings().dreams}>
        <SettingsRow
          label="Time"
          hint="On the server's clock. If the machine sleeps then, dreams start when it wakes."
        >
          <Input
            type="time"
            size="small"
            value={settings().dreamTime}
            onValueChange={(time: string) => {
              if (time) void updateSettings({ dreamTime: time });
            }}
            aria-label="Dream time"
            required
          />
        </SettingsRow>
      </Show>
    </SettingsCard>
  );
}

function Server() {
  return (
    <>
      <ServerCard />
      <Show when={import.meta.env.DEV}>
        <SettingsCard
          title="Test data"
          description="Reopens this tab on made-up data, such as long names, huge lists, or nothing at all. Real sessions are left alone. Only in development."
          bare={
            <div class="flex">
              <SegmentedControl
                aria-label="Test data"
                value={testMode() ?? 'off'}
                onValueChange={(v) =>
                  v &&
                  openWithTestData(
                    v === 'off' ? undefined : (v as (typeof MODES)[number]),
                  )
                }
              >
                <For each={['off', ...MODES] as const}>
                  {(m) => (
                    <SegmentedControlItem value={m}>
                      {m === 'off' ? 'Off' : MODE_LABELS[m]}
                    </SegmentedControlItem>
                  )}
                </For>
              </SegmentedControl>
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

// In the order a new install needs them: a provider before a model. The ids are the
// URL's last segment: /settings/models.
export const SECTIONS: SettingsSection[] = [
  {
    id: 'general',
    label: 'General',
    hint: 'Theme, sounds, voice calls, dreams, and telemetry.',
    icon: AppearanceIcon,
    content: General,
  },
  {
    id: 'providers',
    label: 'Providers',
    hint: 'Where models come from: plans you sign in to, and API keys.',
    icon: ProviderIcon,
    content: Accounts,
  },
  {
    id: 'models',
    label: 'Models',
    hint: 'The model new sessions start with, and the ones the picker offers.',
    icon: ModelIcon,
    content: Models,
  },
  {
    id: 'tools',
    label: 'Tools',
    hint: 'Web access, apps, and MCP servers the agent can use.',
    icon: ConnectionIcon,
    content: () => (
      <>
        <Anchor id="web">
          <WebAccess />
        </Anchor>
        <Anchor id="connectors">
          <ConnectedApps />
        </Anchor>
        <Anchor id="mcp">
          <McpServers />
        </Anchor>
      </>
    ),
  },
  {
    id: 'server',
    label: 'Server',
    hint: 'Which server this page talks to, and the code it runs.',
    icon: ServerIcon,
    content: Server,
  },
];

/**
 * A card with its own address, such as /settings/general#dreams, which the
 * page scrolls to. Its id is the old single page's anchor.
 */
function Anchor(props: { id: string; children: JSX.Element }) {
  const location = useLocation();
  let el: HTMLDivElement | undefined;
  onSettled(() => {
    if (location.hash === `#${props.id}`) el?.scrollIntoView();
  });
  return (
    <div id={props.id} class="scroll-mt-6" ref={(e) => (el = e)}>
      {props.children}
    </div>
  );
}

// The section each anchored card sits in. Links into the old single page
// used these anchors, and Dreams was a section of its own for a while.
const CARDS: Record<string, string> = {
  voice: 'general',
  dreams: 'general',
  telemetry: 'general',
  web: 'tools',
  connectors: 'tools',
  mcp: 'tools',
};

// Sections that were renamed keep their old address.
const MOVED: Record<string, string> = {
  connections: 'tools',
};

function cardHref(card: string) {
  const section = CARDS[card];
  return section && `${paths.settings(section)()}#${card}`;
}

/** Where an old section's address goes now, if it moved. */
export function movedSection(id: string) {
  return MOVED[id] ? paths.settings(MOVED[id])() : cardHref(id);
}

/** Where an anchor into the old single page goes now. */
export function sectionFromAnchor(hash: string) {
  const anchor = hash.slice(1);
  const section = sectionById(anchor);
  return cardHref(anchor) ?? (section && paths.settings(section.id)());
}

export function sectionById(id: string | undefined) {
  return SECTIONS.find((s) => s.id === id);
}
