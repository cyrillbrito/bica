import { For, Show, createMemo, createSignal } from 'solid-js';

import { useSettings } from '../settings';
import { sameModelKey } from '@bica/shared/models';
import {
  modelKey,
  pickable,
  shortName,
  useAccounts,
  useModels,
} from './models';
import type {
  ModelCatalog,
  ModelChoice,
  ThinkingLevel,
} from '@bica/shared/protocol';
import { buttonClass } from '@bica/ui/button/Button';
import Chevron from '@bica/ui/chevron/Chevron';
import { CheckIcon, ProviderIcon, ThoughtIcon } from '@bica/ui/icons/icons';
import {
  NoMatches,
  OptionGroup,
  OptionList,
  optionClass,
} from '@bica/ui/option/Option';
import {
  MenuPopover,
  MenuPopoverSearch,
} from '@bica/ui/menu-popover/MenuPopover';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@bica/ui/segmented-control/SegmentedControl';
import { Select } from '@bica/ui/select/Select';
import { Switch } from '@bica/ui/switch/Switch';
import { matches } from '@bica/ui/text/search';
import { formatTokens } from '../ui/format';

type Model = ModelCatalog['models'][number];

function dollars(n: number) {
  return `$${n >= 10 ? Math.round(n) : n.toFixed(2).replace(/\.?0+$/, '')}`;
}

// "400k context · $1.25 / $10 per 1M": input, then output, price.
function facts(m: Model) {
  const price = !m.cost.input
    ? null
    : m.cost.output
      ? `${dollars(m.cost.input)} / ${dollars(m.cost.output)} per 1M`
      : `${dollars(m.cost.input)} per 1M`;
  return [`${formatTokens(m.contextWindow)} context`, price]
    .filter(Boolean)
    .join(' · ');
}

const EFFORT: Record<ThinkingLevel, [short: string, long: string]> = {
  off: ['Off', 'No thinking'],
  minimal: ['Min', 'Minimal'],
  low: ['Low', 'Low'],
  medium: ['Med', 'Medium'],
  high: ['High', 'High'],
  xhigh: ['XHigh', 'Extra high'],
  max: ['Max', 'Max'],
};

let nextId = 0;

/** `want` when the model has it, else its nearest level. */
function levelFor(m: Model, want: ThinkingLevel): ThinkingLevel {
  if (!m.levels.length || m.levels.includes(want)) return want;
  const order = Object.keys(EFFORT) as ThinkingLevel[];
  const at = order.indexOf(want);
  return [...m.levels].sort(
    (a, b) => Math.abs(order.indexOf(a) - at) - Math.abs(order.indexOf(b) - at),
  )[0]!;
}

/**
 * One chip for model and effort; opens a popover above it (a bottom sheet on
 * phones). Hidden while `value` is undefined (no model set yet), unless
 * `empty` gives the chip a label for that state. `effort={false}` picks a
 * model only.
 */
export default function ModelPicker(props: {
  value: ModelChoice | undefined;
  onChange: (choice: ModelChoice) => void;
  empty?: string;
  effort?: boolean;
  // Name the provider on the chip: the same model can come through several.
  provider?: boolean;
  // Offer the plan accounts under Via too, for a session's pick.
  account?: boolean;
}) {
  const id = `model-picker-${++nextId}`;
  let popover: HTMLDivElement | undefined;
  const catalog = useModels();
  const settings = useSettings();
  const options = createMemo<Model[]>(
    () => pickable(catalog().models, settings().enabled, props.value),
    {
      name: 'modelOptions',
    },
  );
  // Each model and the providers it comes from, one each, in the order
  // Settings → Providers puts them (the catalog's).
  const byKey = createMemo(
    () => {
      const map = new Map<string, Model[]>();
      for (const m of options()) {
        const key = sameModelKey(m.id);
        const list = map.get(key) ?? [];
        if (!list.some((o) => o.provider === m.provider)) list.push(m);
        map.set(key, list);
      }
      return map;
    },
    { name: 'modelsByKey' },
  );
  const sourcesOf = (m: Model) => byKey().get(sameModelKey(m.id)) ?? [m];
  const [query, setQuery] = createSignal('', { name: 'modelQuery' });
  const groups = createMemo(
    () => {
      const byProvider = new Map<string, Model[]>();
      // A model several providers offer is listed once, under the first;
      // Via picks where it comes from.
      const once = [...byKey().values()].map((list) => list[0]!);
      for (const m of once.filter((m) => matches(query(), m.name, m.id))) {
        byProvider.set(m.provider, [...(byProvider.get(m.provider) ?? []), m]);
      }
      return [...byProvider].map(([id, models]) => ({
        id,
        name: catalog().providers.find((p) => p.id === id)?.name ?? id,
        models,
      }));
    },
    { name: 'modelGroups' },
  );
  const current = createMemo(
    () => {
      const v = props.value;
      return v
        ? options().find(
            (m) => m.provider === v.model.provider && m.id === v.model.modelId,
          )
        : undefined;
    },
    { name: 'currentModel' },
  );
  const thinks = () => props.effort !== false && !!current()?.levels.length;
  const providerName = (id: string) =>
    catalog().providers.find((p) => p.id === id)?.name ?? id;
  const sources = () => (current() ? sourcesOf(current()!) : []);
  // A row's model through the provider in use when it has it too, so
  // picking another model stays there.
  const pick = (m: Model) =>
    sourcesOf(m).find((o) => o.provider === props.value?.model.provider) ?? m;
  const accounts = useAccounts();
  // Where the model comes from: the provider, and when it has more than one
  // signed-in account, Auto and each account by its email.
  const via = createMemo(
    () =>
      sources().flatMap((m) => {
        const signedIn = props.account
          ? (accounts()?.accounts ?? []).filter(
              (a) => a.status && a.provider === m.provider,
            )
          : [];
        const name = providerName(m.provider);
        const value = (account = '') => `${m.provider}|${account}`;
        if (signedIn.length < 2) return [{ value: value(), label: name }];
        return [
          { value: value(), label: `${name} · Auto` },
          ...signedIn.map((a) => ({
            value: value(a.id),
            label: `${name} · ${a.email ?? a.name}`,
          })),
        ];
      }),
    { name: 'modelVia' },
  );
  // An account signed out since it was picked reads as Auto.
  const viaValue = () => {
    const v = props.value!;
    const value = `${v.model.provider}|${v.account ?? ''}`;
    return via().some((i) => i.value === value)
      ? value
      : `${v.model.provider}|`;
  };
  // The chip names the provider when it isn't the first one offering the
  // model, unless `provider` names it anyway.
  const elsewhere = () =>
    !props.provider &&
    sources().length > 1 &&
    sources()[0]!.provider !== props.value?.model.provider;
  const [pointed, setPointed] = createSignal<string | null>(null, {
    name: 'modelPointed',
  });
  // The footer speaks for the model you point at, else the picked one.
  const shown = () =>
    options().find((m) => modelKey(m.provider, m.id) === pointed()) ??
    current();
  const effortOn = () => thinks() && !!current();
  // Models that can stop thinking get a switch; effort unfolds under it.
  const canSwitch = () =>
    !!current()?.levels.includes('off') && current()!.levels.length > 1;
  const thinking = () => props.value?.thinkingLevel !== 'off';
  const efforts = () => current()?.levels.filter((l) => l !== 'off') ?? [];
  // The effort to come back to when thinking is switched on again.
  let lastEffort: ThinkingLevel = 'medium';

  return (
    <Show when={(props.value || props.empty) && options().length}>
      <button
        type="button"
        popovertarget={id}
        // Shrinks, so a long model name truncates instead of pushing the
        // composer's send button out of view.
        class={[
          buttonClass({
            plain: true,
            size: 'compact',
            // In Settings it's a field among others, so it's framed like them.
            variant: props.provider ? 'secondary' : 'ghost',
          }),
          'min-w-0 shrink!',
        ]}
        style={{ 'anchor-name': `--${id}` }}
        title={
          props.value &&
          `${current()?.name ?? props.value.model.modelId} · ${modelKey(props.value.model.provider, props.value.model.modelId)}${
            thinks() ? ` · ${EFFORT[props.value.thinkingLevel][1]}` : ''
          }`
        }
      >
        <Show when={props.provider && props.value}>
          <span class="shrink-0 text-muted">
            {catalog().providers.find(
              (p) => p.id === props.value!.model.provider,
            )?.name ?? props.value!.model.provider}
          </span>
        </Show>
        <span class={['truncate', !props.value && 'text-muted']}>
          {props.value
            ? current()
              ? shortName(current()!, options())
              : props.value.model.modelId
            : props.empty}
        </span>
        <Show when={elsewhere()}>
          <span class="shrink-0 text-muted">
            · {providerName(props.value!.model.provider)}
          </span>
        </Show>
        <Show when={thinks()}>
          <span class="shrink-0 text-muted/70 @max-sm/composer:hidden">
            {EFFORT[props.value!.thinkingLevel][0]}
          </span>
        </Show>
        <Chevron
          class={[props.provider ? 'rotate-90' : '-rotate-90', 'text-muted/70']}
        />
      </button>
      <MenuPopover
        ref={(el) => (popover = el)}
        id={id}
        label="Model and effort"
        place={props.provider ? 'bottom-end' : 'top-start'}
        onToggle={(open) => !open && setPointed(null)}
        tray={
          <Show when={shown()}>
            {(m) => (
              <div
                class="truncate px-3 pt-1.5 pb-0.5 text-meta text-muted tabular-nums"
                aria-hidden="true"
              >
                {facts(m())}
              </div>
            )}
          </Show>
        }
      >
        <Show when={options().length > 12}>
          <MenuPopoverSearch
            label="Search models"
            value={query()}
            onInput={setQuery}
          />
        </Show>
        <OptionList class="max-h-[50dvh] md:max-h-80">
          <Show when={!groups().length}>
            <NoMatches>No model matches.</NoMatches>
          </Show>
          <For each={groups()} keyed={(g) => g.id}>
            {(g) => (
              <>
                {/* Labels only help when there is more than one provider. */}
                <Show when={groups().length > 1}>
                  <OptionGroup>{g().name}</OptionGroup>
                </Show>
                <For each={g().models} keyed={(m) => m.id}>
                  {(m) => {
                    const on = () => sources().includes(m());
                    const to = () => pick(m());
                    const key = () => modelKey(to().provider, to().id);
                    return (
                      <button
                        type="button"
                        class={optionClass}
                        title={key()}
                        aria-pressed={on() ? 'true' : 'false'}
                        onPointerEnter={() => setPointed(key())}
                        onFocus={() => setPointed(key())}
                        onClick={() => {
                          popover?.hidePopover();
                          if (on()) return;
                          props.onChange({
                            model: {
                              provider: to().provider,
                              modelId: to().id,
                            },
                            thinkingLevel: levelFor(
                              to(),
                              props.value?.thinkingLevel ?? 'medium',
                            ),
                            ...(props.value?.account &&
                              to().provider === props.value.model.provider && {
                                account: props.value.account,
                              }),
                          });
                        }}
                      >
                        <span class="truncate">{m().name}</span>
                        <Show when={on()}>
                          <span class="swap-in shrink-0 text-muted">
                            <CheckIcon />
                          </span>
                        </Show>
                      </button>
                    );
                  }}
                </For>
              </>
            )}
          </For>
        </OptionList>
        <Show when={effortOn()}>
          <div class="border-t border-line p-1">
            <Show when={canSwitch()}>
              <label class="flex h-8 items-center gap-2.5 rounded-lg px-2 transition-colors hover:bg-hover touch:h-11">
                <span
                  class={[
                    'grid w-5 place-items-center transition-colors',
                    thinking() ? 'text-fg' : 'text-muted',
                  ]}
                >
                  <ThoughtIcon />
                </span>
                <span class="flex-1" title="How hard the model thinks">
                  Thinking
                </span>
                <Switch
                  size="sm"
                  checked={thinking()}
                  aria-label="Thinking"
                  onCheckedChange={(next) =>
                    props.onChange({
                      ...props.value!,
                      thinkingLevel: next
                        ? levelFor(current()!, lastEffort)
                        : 'off',
                    })
                  }
                />
              </label>
            </Show>
            <div
              class="fold"
              data-open={thinking() || !canSwitch() || undefined}
              inert={canSwitch() && !thinking()}
            >
              <div>
                <div
                  class={[
                    'flex items-center gap-2 py-1 pr-1',
                    canSwitch() ? 'pl-9.5' : 'pl-2',
                  ]}
                >
                  <span class="flex-1 text-meta text-muted">Effort</span>
                  <SegmentedControl
                    size="small"
                    aria-label="Effort"
                    value={props.value!.thinkingLevel}
                    onValueChange={(level) => {
                      if (!level) return;
                      lastEffort = level;
                      props.onChange({
                        ...props.value!,
                        thinkingLevel: level,
                      });
                    }}
                  >
                    <For each={efforts()}>
                      {(level) => (
                        <SegmentedControlItem
                          value={level}
                          title={EFFORT[level][1]}
                        >
                          {EFFORT[level][0]}
                        </SegmentedControlItem>
                      )}
                    </For>
                  </SegmentedControl>
                </div>
              </div>
            </div>
          </div>
        </Show>
        <Show when={props.value && via().length > 1}>
          <div class="border-t border-line p-1">
            <div class="flex items-center gap-2.5 py-1 pr-1 pl-2">
              <span class="grid w-5 place-items-center text-muted">
                <ProviderIcon />
              </span>
              <span class="shrink-0" title="Where the model runs">
                Via
              </span>
              <Select
                class="ml-auto min-w-0 max-w-60"
                size="sm"
                aria-label="Via"
                items={via()}
                value={viaValue()}
                onValueChange={(value) => {
                  const [provider, account] = value.split('|');
                  const to = sources().find((m) => m.provider === provider);
                  if (!to) return;
                  props.onChange({
                    model: { provider: to.provider, modelId: to.id },
                    thinkingLevel: levelFor(to, props.value!.thinkingLevel),
                    ...(account && { account }),
                  });
                }}
              />
            </div>
          </div>
        </Show>
      </MenuPopover>
    </Show>
  );
}
