import { For } from 'solid-js';

import { updateSettings, useSettings } from '../settings';
import { Card, Setting } from '../ui/Card';
import { Segmented, segmentClass } from '../ui/Segmented';
import TextArea from '../ui/TextArea';

const SPEEDS = [
  { label: 'Slow', value: 0.75 },
  { label: 'Relaxed', value: 0.9 },
  { label: 'Normal', value: 1 },
  { label: 'Fast', value: 1.2 },
];

/** How voice calls sound, in every session; each applies from the next call. */
export default function VoiceSettings() {
  const settings = useSettings();
  const voice = () => settings().voice;

  return (
    <Card title="Voice calls" footer="Applies from the next call.">
      <Setting label="Speed">
        <Segmented>
          <For each={SPEEDS} keyed={(s) => s.value}>
            {(s) => (
              <button
                type="button"
                class={segmentClass}
                data-on={voice().speed === s().value ? '' : undefined}
                aria-pressed={voice().speed === s().value ? 'true' : 'false'}
                onClick={() =>
                  void updateSettings({
                    voice: { ...voice(), speed: s().value },
                  })
                }
              >
                {s().label}
              </button>
            )}
          </For>
        </Segmented>
      </Setting>
      <label class="flex flex-col gap-2 px-3.5 py-3">
        <span class="flex flex-col gap-0.5">
          <span>Instructions</span>
          <span class="text-meta text-muted">
            Added to what the voice is told: a language, a pace, a role.
          </span>
        </span>
        <TextArea
          rows="3"
          framed
          class="max-h-60 min-h-20 px-3 py-2.5"
          value={voice().instructions}
          placeholder="E.g. I'm learning French. Talk with me yourself in simple French, speak slowly with clear pauses, and gently correct my mistakes."
          onChange={(e) =>
            void updateSettings({
              voice: { ...voice(), instructions: e.currentTarget.value },
            })
          }
        />
      </label>
    </Card>
  );
}
