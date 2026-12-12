import { Show, createEffect, createSignal } from 'solid-js';

import { updateProject, useProjects } from './projects';
import Alert from '../ui/Alert';
import { Button } from '@bica/ui/button/Button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@bica/ui/dialog/Dialog';
import { TextField } from '@bica/ui/text-field/TextField';
import { errorText } from '../ui/errors';

const [open, setOpen] = createSignal(false);
const [projectId, setProjectId] = createSignal<string>();

export function openEditProject(id: string) {
  setProjectId(id);
  setOpen(true);
}

/** Renames one project. */
export default function EditProject() {
  const projects = useProjects();
  const project = () => projects().find((p) => p.id === projectId());
  const [name, setName] = createSignal('', { name: 'editProjectName' });
  const [error, setError] = createSignal('', { name: 'editProjectError' });
  const [saving, setSaving] = createSignal(false, {
    name: 'editProjectSaving',
  });

  // Filled on open, so a poll landing mid-edit doesn't undo what you typed.
  createEffect(open, (o) => {
    if (!o) return;
    setName(project()?.name ?? '');
    setError('');
  });

  const save = async (e: SubmitEvent) => {
    e.preventDefault();
    const id = projectId();
    if (!id || !name().trim()) return;
    setSaving(true);
    try {
      await updateProject(id, { name: name() });
      setOpen(false);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open()} onOpenChange={setOpen}>
      <DialogContent size="md">
        <DialogHeader title="Edit project" />
        <DialogBody>
          <form
            id="edit-project"
            class="flex flex-col gap-4 text-fg *:shrink-0"
            onSubmit={save}
          >
            <Show when={error()}>
              <Alert>{error()}</Alert>
            </Show>
            <p
              class="truncate text-left font-mono text-meta text-muted [direction:rtl]"
              title={project()?.path}
            >
              <bdi>{project()?.path}</bdi>
            </p>
            <TextField label="Name" value={name()} onInput={setName} required />
          </form>
        </DialogBody>
        <DialogFooter>
          <Button
            size="small"
            variant="primary"
            type="submit"
            form="edit-project"
            loading={saving()}
            disabled={!name().trim()}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
