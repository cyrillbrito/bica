import { Title } from '@solidjs/meta';
import { useNavigate } from '@solidjs/router';
import { For, Show, onSettled } from 'solid-js';

import { paths } from '../../router';
import { ChevronIcon, ChevronLeftIcon } from '@bica/ui/icons/icons';
import PageBody from '@bica/ui/page/PageBody';
import { rowClass } from '@bica/ui/list/List';
import { trayCardClass, trayClass } from '@bica/ui/settings-card/SettingsCard';
import PageHeader from '@bica/ui/page/PageHeader';
import TopBar from '../TopBar';
import { SECTIONS, sectionById } from './sections';

// The phone's first settings screen: a list of sections, each opening its
// own page, as iOS Settings does. Desktop goes straight to General, since
// the sidebar already lists the sections.
function SectionList() {
  return (
    <nav aria-label="Settings" class={trayClass}>
      <div class={trayCardClass}>
        <For each={SECTIONS}>
          {(s) => (
            <a
              href={paths.settings(s.id)()}
              class={[
                rowClass,
                'min-h-12 items-center transition-colors hover:bg-hover [&>svg]:text-muted',
              ]}
            >
              {s.icon({})}
              <span class="min-w-0 flex-1 truncate text-ui font-medium">
                {s.label}
              </span>
              <ChevronIcon class="text-faint" />
            </a>
          )}
        </For>
      </div>
    </nav>
  );
}

export default function SettingsPage(props: { section?: string }) {
  const navigate = useNavigate();
  const section = () => sectionById(props.section);

  onSettled(() => {
    if (!props.section && matchMedia('(min-width: 768px)').matches)
      navigate(paths.settings('general')(), { replace: true });
  });

  return (
    <>
      <Title>{section() ? `${section()!.label} · Settings` : 'Settings'}</Title>
      <TopBar bare>
        <Show when={section()}>
          <a
            href={paths.settings()}
            aria-label="All settings"
            class="-ml-1 grid size-8 place-items-center rounded-md text-muted hover:text-fg md:hidden"
          >
            <ChevronLeftIcon class="size-5" />
          </a>
        </Show>
      </TopBar>
      <PageBody>
        <Show
          when={section()}
          fallback={
            <>
              <PageHeader title="Settings" />
              <SectionList />
            </>
          }
        >
          {(s) => (
            <>
              <PageHeader title={s().label} description={s().hint} />
              {s().content()}
            </>
          )}
        </Show>
      </PageBody>
    </>
  );
}
