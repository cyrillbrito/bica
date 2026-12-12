import { Show, untrack } from 'solid-js';

import { VOICES, type VoiceSettings } from '@bica/shared/protocol';
import { paths } from '../router';
import { updateSettings, useSettings } from '../settings';
import { SettingsCard, SettingsRow } from '@bica/ui/settings-card/SettingsCard';
import { Select } from '@bica/ui/select/Select';
import { Switch } from '@bica/ui/switch/Switch';
import { Textarea } from '@bica/ui/textarea/Textarea';
import { useVoiceSignedIn } from './voice';

const VOICE_ITEMS = [
  { value: '', label: 'Same as ChatGPT' },
  ...VOICES.map((v) => ({ value: v, label: v[0]!.toUpperCase() + v.slice(1) })),
];

/**
 * Calls and dictation, in every session. Shown without the sign-in too, so
 * anyone finds that voice exists and what it needs.
 */
export default function VoiceSettings() {
  const settings = useSettings();
  const signedIn = useVoiceSignedIn();
  const voice = () => settings().voice;
  const change = (next: Partial<VoiceSettings>) =>
    void updateSettings({ voice: { ...voice(), ...next } });

  const title = 'Voice calls';
  const description = 'Talk to a session in a call, and dictate on the phone.';
  const toggle = () => (
    <Show when={signedIn()}>
      <Switch
        aria-label="Voice"
        checked={voice().enabled}
        onCheckedChange={(enabled) => change({ enabled })}
      />
    </Show>
  );

  return (
    <Show
      when={signedIn() && voice().enabled}
      fallback={
        <SettingsCard
          title={title}
          description={description}
          aside={toggle()}
          bare={
            <p class="text-meta text-pretty text-muted">
              <Show
                when={signedIn()}
                fallback={
                  <>
                    Voice runs on a ChatGPT plan, through the OpenAI Codex
                    (legacy) sign-in in{' '}
                    <a
                      href={paths.settings('providers')()}
                      class="underline hover:text-fg"
                    >
                      Providers
                    </a>
                    .
                  </>
                }
              >
                Off: no call or dictate buttons anywhere.
              </Show>
            </p>
          }
        />
      }
    >
      <SettingsCard
        title={title}
        description={description}
        aside={toggle()}
        footer="Applies from the next call."
      >
        <SettingsRow label="Voice" hint="Who speaks in calls.">
          <Select
            aria-label="Voice"
            size="sm"
            items={VOICE_ITEMS}
            value={voice().voice ?? ''}
            onValueChange={(v) =>
              change({ voice: VOICES.find((name) => name === v) })
            }
          />
        </SettingsRow>
        <label class="flex flex-col gap-2 px-3.5 py-2.5">
          <span class="flex flex-col gap-0.5">
            <span>Instructions</span>
            <span class="text-meta text-muted">
              Added to what the voice is told in every call.
            </span>
          </span>
          <Textarea
            rows="3"
            autoResize
            class="[&_textarea]:max-h-60 [&_textarea]:min-h-20"
            // Read once: a settings update must not wipe what's being typed.
            defaultValue={untrack(() => voice().instructions)}
            placeholder="E.g. Speak slowly, and keep answers to a sentence or two."
            onChange={(e) => change({ instructions: e.currentTarget.value })}
          />
        </label>
      </SettingsCard>
    </Show>
  );
}
