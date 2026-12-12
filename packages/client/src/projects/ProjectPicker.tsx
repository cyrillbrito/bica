import { For, Show, createSignal } from 'solid-js';

import { addProject, listDirs, setCurrentTarget } from './projects';
import type { DirListing } from '@bica/shared/protocol';
import Alert from '../ui/Alert';
import { Button } from '@bica/ui/button/Button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@bica/ui/dialog/Dialog';
import { ArrowUpIcon, FolderIcon } from '@bica/ui/icons/icons';
import { NoMatches, OptionList, optionClass } from '@bica/ui/option/Option';
import { Badge } from '@bica/ui/badge/Badge';
import { errorText } from '../ui/errors';

const [open, setOpen] = createSignal(false);
const [listing, setListing] = createSignal<DirListing>();
const [error, setError] = createSignal('');

async function go(path?: string) {
  try {
    setListing(await listDirs(path));
    setError('');
  } catch (e) {
    setError(errorText(e));
  }
}

export function openProjectPicker() {
  setOpen(true);
  void go(listing()?.path);
}

export default function ProjectPicker() {
  const add = async () => {
    const path = listing()?.path;
    if (!path) return;
    try {
      // A worktree joins its repo's project, so pick that folder in it.
      setCurrentTarget({ projectId: await addProject(path), cwd: path });
      setOpen(false);
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <Dialog open={open()} onOpenChange={setOpen}>
      <DialogContent size="md" class="md:h-[min(36rem,85dvh)]">
        <DialogHeader title="Add project" />
        <div class="mx-4 flex h-9 shrink-0 items-center gap-1 rounded-lg bg-field px-1">
          <Button
            square
            variant="ghost"
            size="small"
            title="Parent folder"
            disabled={!listing()?.parent}
            onClick={() => go(listing()?.parent ?? undefined)}
          >
            <ArrowUpIcon />
          </Button>
          {/* rtl so a long path is cut at the start; bdi keeps its slashes in order. */}
          <span class="min-w-0 flex-1 truncate text-left font-mono text-meta text-muted [direction:rtl]">
            <bdi>{listing()?.path}</bdi>
          </span>
        </div>
        <Show when={error()}>
          <Alert class="mx-4">{error()}</Alert>
        </Show>
        <DialogBody class="px-2! text-fg">
          <OptionList inset={2} class="flex-1">
            <For
              each={listing()?.dirs}
              keyed={(d) => d.path}
              fallback={
                <Show when={listing()}>
                  <NoMatches>No folders here</NoMatches>
                </Show>
              }
            >
              {(d) => (
                <button
                  type="button"
                  class={[optionClass, 'text-muted hover:text-fg']}
                  onClick={() => go(d().path)}
                >
                  <FolderIcon />
                  <span class="flex-1 truncate">{d().name}</span>
                  <Show when={d().git}>
                    <Badge variant="caption" color="neutral">
                      git
                    </Badge>
                  </Show>
                </button>
              )}
            </For>
          </OptionList>
        </DialogBody>
        <DialogFooter>
          <Button
            size="small"
            variant="primary"
            disabled={!listing()}
            onClick={add}
          >
            Add this folder
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
