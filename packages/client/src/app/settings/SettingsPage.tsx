import { Title } from '@solidjs/meta';
import { useLocation, useNavigate } from '@solidjs/router';
import { For, Show, createEffect, onSettled } from 'solid-js';

import { ArrowLeftSIcon, ArrowRightSIcon } from '@bica/ui/icons/icons';
import { paths } from '../../router';
import TopBar from '../TopBar';
import {
  SECTIONS,
  movedSection,
  sectionById,
  sectionFromAnchor,
} from './sections';

// The phone's first settings screen: a list of sections, each opening its
// own page, as iOS Settings does. Desktop goes straight to General, since
// the sidebar already lists the sections.
function SectionList() {
  return (
    <nav
      aria-label="Settings"
      class="flex flex-col overflow-hidden rounded-card border border-line bg-surface"
    >
      <For each={SECTIONS}>
        {(s) => (
          <a
            href={paths.settings(s.id)()}
            class="flex min-h-14 items-center gap-3 border-t border-line px-4 py-2 first:border-t-0 hover:bg-panel-hover [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-muted"
          >
            {s.icon({})}
            <span class="flex min-w-0 flex-1 flex-col">
              <span class="text-body-medium">{s.label}</span>
              <span class="truncate text-caption-1-regular text-muted">
                {s.hint}
              </span>
            </span>
            <ArrowRightSIcon class="text-faint" />
          </a>
        )}
      </For>
    </nav>
  );
}

export default function SettingsPage(props: { section?: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const section = () => sectionById(props.section);

  createEffect(
    () => props.section && movedSection(props.section),
    (moved) => {
      if (moved) navigate(paths.settings(moved)(), { replace: true });
    },
    { name: 'redirectMovedSection' },
  );

  onSettled(() => {
    if (props.section) return;
    const fromAnchor = sectionFromAnchor(location.hash);
    if (fromAnchor) navigate(paths.settings(fromAnchor)(), { replace: true });
    else if (matchMedia('(min-width: 768px)').matches)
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
            <ArrowLeftSIcon class="size-5" />
          </a>
        </Show>
        {/* From md the page's own header carries the title. */}
        <h1 class={['truncate', section() && 'md:hidden']}>
          {section()?.label ?? 'Settings'}
        </h1>
      </TopBar>
      <div class="flex-1 overflow-y-auto overscroll-contain">
        <div class="chat-column flex flex-col gap-6 pt-4 pb-8 md:pt-10">
          <Show when={section()} fallback={<SectionList />}>
            {(s) => (
              <>
                {/* PageHeader's markup; on the phone the top bar has the title. */}
                <header class="flex items-start gap-3">
                  <div class="flex min-w-0 flex-1 flex-col gap-1">
                    <h1 class="text-title-2-medium text-balance [overflow-wrap:anywhere] max-md:hidden">
                      {s().label}
                    </h1>
                    <p class="text-body-regular text-pretty text-muted">
                      {s().hint}
                    </p>
                  </div>
                </header>
                {s().content()}
              </>
            )}
          </Show>
        </div>
      </div>
    </>
  );
}
