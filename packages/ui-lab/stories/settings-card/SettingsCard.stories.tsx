import { Button } from '@bica/ui/button/Button';
import { PlusIcon } from '@bica/ui/icons/icons';
import {
  SettingsCard,
  SettingsRow,
  SettingsToggle,
  addRowClass,
  addTileClass,
  valueClass,
} from '@bica/ui/settings-card/SettingsCard';
import { createSignal } from 'solid-js';

/** Ours only: BoardUI's free tier has no settings group to compare with. */
export function States() {
  const [sounds, setSounds] = createSignal(true);
  const [thinking, setThinking] = createSignal(false);
  return (
    <div class="flex w-[34rem] max-w-full flex-col gap-6">
      <SettingsCard title="Appearance" footer="Saved on this device.">
        <SettingsToggle
          label="Sounds"
          hint="Plays when a session finishes, asks you something, or fails."
          checked={sounds()}
          onChange={setSounds}
        />
        <SettingsToggle
          label="Hide thinking"
          hint="Leaves the model's thinking out of transcripts."
          checked={thinking()}
          onChange={setThinking}
        />
        <SettingsToggle
          label="Screen recordings"
          hint="Needs usage data on."
          checked={false}
          onChange={() => {}}
          disabled
        />
      </SettingsCard>
      <SettingsCard
        title="Server"
        description="Which server this page talks to."
      >
        <SettingsRow label="Address">
          <span class={valueClass}>
            <span>localhost:3141</span>
          </span>
        </SettingsRow>
        <SettingsRow label="Account" hint="Key ending in f3a9">
          <Button variant="secondary" size="xs">
            Remove
          </Button>
        </SettingsRow>
        <button type="button" class={addRowClass}>
          <span class={addTileClass} aria-hidden="true">
            <PlusIcon />
          </span>
          Add provider
        </button>
      </SettingsCard>
    </div>
  );
}
