import { For, Show } from 'solid-js';

import { VOICES, type VoiceSettings } from '@bica/shared/protocol';
import { updateSettings, useSettings } from '../settings';
import { Card, Setting } from '../ui/Card';
import Select from '../ui/Select';
import { Switch } from '../ui/Switch';
import TextArea from '../ui/TextArea';
import { useVoiceSignedIn } from './voice';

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

  return (
    <Card
      title="Voice"
      description="Talk to a session in a call, and dictate on the phone."
      aside={
        <Show when={signedIn()}>
          <Switch
            label="Voice"
            checked={voice().enabled}
            onChange={(enabled) => change({ enabled })}
          />
        </Show>
      }
      footer={signedIn() && voice().enabled && 'Applies from the next call.'}
    >
      <Show
        when={signedIn()}
        fallback={
          <p class="px-3.5 py-3 text-muted">
            Voice runs on a ChatGPT plan, through the OpenAI Codex (legacy)
            sign-in in{' '}
            <a href="/settings#providers" class="underline hover:text-fg">
              Providers
            </a>
            .
          </p>
        }
      >
        <Show
          when={voice().enabled}
          fallback={
            <p class="px-3.5 py-3 text-muted">
              Off: no call or dictate buttons anywhere.
            </p>
          }
        >
          <Setting label="Voice" hint="Who speaks in calls.">
            <Select
              aria-label="Voice"
              onChange={(e) =>
                change({
                  voice: VOICES.find((v) => v === e.currentTarget.value),
                })
              }
            >
              <option value="" selected={!voice().voice}>
                Same as ChatGPT
              </option>
              <For each={VOICES}>
                {(v) => (
                  // `selected`, not the select's `value`, which is set
                  // before the options exist.
                  <option value={v} selected={voice().voice === v}>
                    {v[0]!.toUpperCase() + v.slice(1)}
                  </option>
                )}
              </For>
            </Select>
          </Setting>
          <label class="flex flex-col gap-2 px-3.5 py-3">
            <span class="flex flex-col gap-0.5">
              <span>Instructions</span>
              <span class="text-meta text-muted">
                Added to what the voice is told in every call.
              </span>
            </span>
            <TextArea
              rows="3"
              framed
              class="max-h-60 min-h-20 px-3 py-2.5"
              value={voice().instructions}
              placeholder="E.g. Speak slowly, and keep answers to a sentence or two."
              onChange={(e) => change({ instructions: e.currentTarget.value })}
            />
          </label>
        </Show>
      </Show>
    </Card>
  );
}
