import { For, Show, createMemo, createSignal } from 'solid-js';
import type { Project, Workspace } from '@bica/shared/protocol';

import { buttonClass } from '@bica/ui/button/Button';
import Chevron from '@bica/ui/chevron/Chevron';
import {
  BranchIcon,
  CheckIcon,
  FolderIcon,
  PlusIcon,
} from '@bica/ui/icons/icons';
import { isTouch } from '../ui/layout';
import { createActiveOption } from '@bica/ui/option/listKeys';
import { NoMatches, optionClass } from '@bica/ui/option/Option';
import {
  MenuPopover,
  MenuPopoverSearch,
} from '@bica/ui/menu-popover/MenuPopover';
import { matches } from '@bica/ui/text/search';
import { folderName, type Target } from './projects';

interface Item {
  key: string;
  label: string;
  path?: string;
  kind: 'main' | 'existing' | 'new';
}

export default function WorkspaceSelect(props: {
  project: Project;
  workspace: Workspace;
  worktree: boolean;
  onChange: (target: Target) => void;
}) {
  const id = 'home-workspace';
  let popover: HTMLDivElement | undefined;
  let input: HTMLInputElement | undefined;
  const [query, setQuery] = createSignal('', { name: 'workspaceQuery' });
  const selected = () =>
    props.worktree
      ? 'new'
      : props.workspace.main
        ? 'main'
        : props.workspace.path;
  const label = () =>
    props.worktree
      ? 'New worktree'
      : props.workspace.main
        ? 'Main folder'
        : (props.workspace.branch ?? folderName(props.workspace.path));
  const items = createMemo(
    () => {
      const main = props.project.workspaces.find((w) => w.main);
      const all: Item[] = [
        {
          key: 'main',
          kind: 'main',
          label: 'Main folder',
          path: main?.path ?? props.project.path,
        },
        ...props.project.workspaces
          .filter((w) => !w.main)
          .map((w): Item => ({
            key: w.path,
            kind: 'existing',
            label: w.branch ?? folderName(w.path),
            path: w.path,
          })),
        { key: 'new', kind: 'new', label: 'New worktree' },
      ];
      return all.filter((i) => matches(query(), i.label, i.path ?? ''));
    },
    { name: 'workspaceItems' },
  );
  const choose = (item: Item | undefined) => {
    if (!item) return;
    props.onChange({
      projectId: props.project.id,
      cwd: item.kind === 'existing' ? item.path : undefined,
      worktree: item.kind === 'new' || undefined,
    });
    popover?.hidePopover();
  };
  const nav = createActiveOption({
    id,
    count: () => items().length,
    choose: (i) => choose(items()[i]),
  });

  return (
    <>
      <button
        type="button"
        popovertarget={id}
        class={[
          buttonClass({ plain: true, size: 'compact', variant: 'ghost' }),
          'max-w-1/2 min-w-0',
        ]}
        style={{ 'anchor-name': `--${id}` }}
        aria-label="Workspace"
        title={
          props.worktree
            ? 'A new worktree and branch from the default branch, named after the session'
            : props.workspace.path
        }
      >
        <Show
          when={props.worktree}
          fallback={
            <Show when={props.workspace.main} fallback={<BranchIcon />}>
              <FolderIcon />
            </Show>
          }
        >
          <PlusIcon />
        </Show>
        <span class="truncate">{label()}</span>
        <Chevron class="rotate-90 text-muted/70" />
      </button>
      <MenuPopover
        id={id}
        label="Workspace"
        ref={(el) => (popover = el)}
        onToggle={(open) => {
          if (!open) return;
          setQuery('');
          nav.move(0);
          if (!isTouch()) input?.focus();
        }}
      >
        <MenuPopoverSearch
          ref={(el) => (input = el)}
          controls={`${id}-list`}
          activeId={nav.activeId()}
          label="Search workspaces"
          placeholder="Search workspaces…"
          value={query()}
          onInput={(v) => {
            setQuery(v);
            nav.move(0);
          }}
          onKeyDown={(e) => nav.onKeyDown(e)}
        />
        <div
          id={`${id}-list`}
          role="listbox"
          aria-label="Workspaces"
          class="flex max-h-[60dvh] flex-col overflow-y-auto overscroll-contain p-1 md:max-h-[min(24rem,60dvh)]"
        >
          <Show when={!items().length}>
            <NoMatches />
          </Show>
          <For each={items()} keyed={(i) => i.key}>
            {(item, n) => (
              <div
                id={nav.optionId(n())}
                data-active={nav.active() === n() ? '' : undefined}
                class={optionClass}
                role="option"
                aria-selected={selected() === item().key ? 'true' : 'false'}
                title={item().path}
                onPointerMove={() => nav.hover(n())}
                onClick={() => choose(item())}
              >
                <span class="grid size-4 shrink-0 place-items-center text-muted [&_svg]:size-3.5">
                  <Show
                    when={item().kind === 'new'}
                    fallback={
                      <Show
                        when={item().kind === 'main'}
                        fallback={<BranchIcon />}
                      >
                        <FolderIcon />
                      </Show>
                    }
                  >
                    <PlusIcon />
                  </Show>
                </span>
                <span class="min-w-0 flex-1 truncate">{item().label}</span>
                <Show when={selected() === item().key}>
                  <span class="shrink-0 text-muted">
                    <CheckIcon />
                  </span>
                </Show>
              </div>
            )}
          </For>
        </div>
      </MenuPopover>
    </>
  );
}
