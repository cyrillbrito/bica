import { Title } from '@solidjs/meta';
import { type RouteProps } from '@solidjs/router';
import { For, Show, createMemo } from 'solid-js';

import { Button, buttonClass } from '@bica/ui/button/Button';

import ArtifactViewer from '../../artifacts/ArtifactViewer';
import {
  artifactMode,
  artifactTheme,
  pageUrl,
  setArtifactMode,
  setArtifactTheme,
  useArtifacts,
  type ArtifactMode,
} from '../../artifacts/artifacts';
import TopBar from '../../app/TopBar';
import PinButton from '../../pins/PinButton';
import { usePins } from '../../pins/pins';
import { paths } from '../../router';
import { MenuButton } from '@bica/ui/context-menu/ContextMenu';
import Empty from '@bica/ui/empty/Empty';
import { Select } from '@bica/ui/select/Select';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@bica/ui/segmented-control/SegmentedControl';
import {
  ArtifactIcon,
  CheckIcon,
  DownloadIcon,
  ExternalIcon,
  MoonIcon,
  SunIcon,
  SystemThemeIcon,
} from '@bica/ui/icons/icons';
import { theme as appTheme } from '../../ui/theme';

const MODES: { id: ArtifactMode; label: string; icon: typeof SunIcon }[] = [
  { id: 'bica', label: 'Match Bica', icon: SystemThemeIcon },
  { id: 'light', label: 'Light', icon: SunIcon },
  { id: 'dark', label: 'Dark', icon: MoonIcon },
];

/** One artifact full page, with its theme and light or dark (docs/artifacts.md). */
export default function ArtifactPage(props: RouteProps<'/artifacts/:name'>) {
  const artifacts = useArtifacts();
  const info = createMemo(
    () => artifacts().list.find((a) => a.name === props.params.name),
    { name: 'artifactInfo' },
  );
  const pins = usePins();
  const page = () => ({
    kind: 'artifact' as const,
    name: props.params.name,
    title: info()?.title,
  });
  const mode = () => (artifactMode() === 'bica' ? appTheme() : artifactMode());
  const query = () => ({ theme: artifactTheme(), mode: mode() });

  return (
    <Show
      when={info()}
      fallback={
        <>
          <Title>Artifact not found</Title>
          <TopBar
            actions={
              <Show when={pins.isPinned(page())}>
                <PinButton size="small" page={page()} />
              </Show>
            }
          />
          <Empty
            icon={<ArtifactIcon />}
            title="Artifact not found"
            action={
              <a
                href={paths.artifacts()}
                class={buttonClass({
                  plain: true,
                  variant: 'secondary',
                  size: 'small',
                })}
              >
                <span class="px-0.5">Back to Artifacts</span>
              </a>
            }
          >
            Its file was renamed or deleted.
          </Empty>
        </>
      }
    >
      {(a) => (
        <>
          <Title>{a().title}</Title>
          <TopBar
            actions={
              <>
                {/* On the phone these two go into the ⋯ menu. */}
                <div class="contents max-md:hidden">
                  <Select
                    size="sm"
                    aria-label="Theme"
                    items={artifacts().themes.map((t) => ({
                      value: t.id,
                      label: t.label,
                    }))}
                    value={artifactTheme()}
                    onValueChange={setArtifactTheme}
                  />
                  <SegmentedControl
                    size="small"
                    class="mr-1"
                    aria-label="Theme"
                    value={artifactMode()}
                    onValueChange={(v) => v && setArtifactMode(v)}
                  >
                    <For each={MODES}>
                      {(m) => (
                        <SegmentedControlItem
                          value={m.id}
                          class="px-1.5! touch:px-2.5!"
                          title={m.label}
                          aria-label={m.label}
                        >
                          <m.icon />
                        </SegmentedControlItem>
                      )}
                    </For>
                  </SegmentedControl>
                </div>
                <Button
                  square
                  variant="ghost"
                  size="small"
                  title="Open in a new tab"
                  class="max-md:hidden"
                  onClick={() =>
                    window.open(pageUrl(a().name, query()), '_blank')
                  }
                >
                  <ExternalIcon />
                </Button>
                <Button
                  square
                  variant="ghost"
                  size="small"
                  title="Export as one HTML file"
                  onClick={() => {
                    const link = document.createElement('a');
                    link.href = pageUrl(a().name, { ...query(), download: '' });
                    link.download = `${a().name}.html`;
                    link.click();
                  }}
                >
                  <DownloadIcon />
                </Button>
                <PinButton size="small" page={page()} />
                <MenuButton
                  size="small"
                  class="md:hidden"
                  title="Theme"
                  items={() => [
                    ...artifacts().themes.map((t) => ({
                      label: t.label,
                      icon: t.id === artifactTheme() ? <CheckIcon /> : <span />,
                      onSelect: () => setArtifactTheme(t.id),
                    })),
                    'separator' as const,
                    ...MODES.map((m) => ({
                      label: m.label,
                      icon: artifactMode() === m.id ? <CheckIcon /> : <span />,
                      onSelect: () => setArtifactMode(m.id),
                    })),
                  ]}
                />
              </>
            }
          >
            <a
              href={paths.artifacts()}
              class="shrink-0 text-muted transition-colors hover:text-fg max-sm:hidden"
            >
              Artifacts
            </a>
            <span class="shrink-0 text-faint max-sm:hidden" aria-hidden="true">
              /
            </span>
            <h1>{a().title}</h1>
          </TopBar>
          <ArtifactViewer
            name={a().name}
            title={a().title}
            updated={a().updated}
          />
        </>
      )}
    </Show>
  );
}
