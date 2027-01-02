import { For, Show, createMemo, createSignal } from 'solid-js';

import { isOn } from '@bica/shared/models';
import { updateSettings, useSettings } from '../settings';
import { modelKey, useModels } from './models';
import Chevron from '@bica/ui/chevron/Chevron';
import { CheckMark } from '@bica/ui/check-mark/CheckMark';
import { MenuPopoverSearch } from '@bica/ui/menu-popover/MenuPopover';
import { NoMatches, OptionList, optionClass } from '@bica/ui/option/Option';
import { SettingsCard } from '@bica/ui/settings-card/SettingsCard';
import { matches } from '@bica/ui/text/search';

/**
 * Settings → Models → Model list: every model of the connected providers, each on
 * or off. The pickers offer the ones that are on.
 */
export default function ModelSwitches() {
  const catalog = useModels();
  const settings = useSettings();
  const [query, setQuery] = createSignal('', { name: 'modelSwitchQuery' });
  const groups = createMemo(
    () =>
      catalog()
        .providers.map((p) => {
          const models = catalog()
            .models.filter((m) => m.provider === p.id)
            .map((m) => {
              const key = modelKey(m.provider, m.id);
              return { ...m, key, on: isOn(key, settings().models) };
            });
          return {
            id: p.id,
            name: p.name,
            on: models.filter((m) => m.on).length,
            all: models.length,
            found: models.filter((m) => matches(query(), m.name, m.id, p.name)),
          };
        })
        .filter((g) => g.found.length),
    { name: 'modelSwitchGroups' },
  );
  return (
    <SettingsCard
      title="Model list"
      description="The model pickers offer the ones that are on. The ones you haven't changed follow Bica's defaults, which updates can change."
    >
      <MenuPopoverSearch
        label="Search models"
        value={query()}
        onInput={setQuery}
      />
      <Show when={!groups().length}>
        <NoMatches>
          {query() ? 'No model matches.' : 'No provider is connected.'}
        </NoMatches>
      </Show>
      <For each={groups()} keyed={(g) => g.id}>
        {(g) => (
          <details class="group/provider expand" open={!!query()}>
            <summary class="flex min-h-10 cursor-pointer list-none items-center gap-2 px-3.5 transition-colors hover:bg-hover touch:min-h-11 [&::-webkit-details-marker]:hidden">
              <Chevron class="text-muted group-open/provider:rotate-90" />
              <span class="min-w-0 flex-1 truncate font-medium">
                {g().name}
              </span>
              <span class="shrink-0 text-meta text-muted tabular-nums">
                {g().on} of {g().all} on
              </span>
            </summary>
            <OptionList role="group" label={g().name} class="px-1 pb-1">
              <For each={g().found} keyed={(m) => m.key}>
                {(m) => (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={m().on ? 'true' : 'false'}
                    class={['group/opt', optionClass]}
                    title={m().key}
                    onClick={() =>
                      void updateSettings({ models: { [m().key]: !m().on } })
                    }
                  >
                    <CheckMark on={m().on} />
                    <span class="min-w-0 flex-1 truncate">{m().name}</span>
                  </button>
                )}
              </For>
            </OptionList>
          </details>
        )}
      </For>
    </SettingsCard>
  );
}
