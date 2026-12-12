import { createSignal } from 'solid-js';

import type { WorkspaceRef } from '@bica/shared/protocol';
import { request } from '../socket/socket';
import { confirmAction } from '@bica/ui/confirm/Confirm';
import { toast } from '@bica/ui/toast/Toast';

const [removing, setRemoving] = createSignal<ReadonlySet<string>>(new Set(), {
  name: 'removingWorktrees',
});

/** Whether the worktree at `cwd` is being removed, so its rows fade. */
export function isRemoving(cwd: string | undefined) {
  return !!cwd && removing().has(cwd);
}

function mark(cwd: string, on: boolean) {
  setRemoving((set) => {
    const next = new Set(set);
    if (on) next.add(cwd);
    else next.delete(cwd);
    return next;
  });
}

/** Removes a worktree; without force, what that would lose instead. */
function removeWorktree(projectId: string, cwd: string, force = false) {
  return request('worktree.cleanUp', { projectId, cwd, force });
}

/**
 * Removes a worktree, and asks first when that would lose uncommitted files
 * or unmerged commits. False: the user kept it, or it failed, which the
 * toast says.
 */
export async function removeWorktreeAsking(
  projectId: string,
  cwd: string,
  label: string,
) {
  const removingLabel = `Removing ${label}…`;
  let id = toast.loading(removingLabel);
  mark(cwd, true);
  try {
    const risk = await removeWorktree(projectId, cwd);
    if (risk) {
      toast.dismiss(id);
      mark(cwd, false);
      const yes = await confirmAction({
        title: `Delete ${label}?`,
        message: `${label} has ${risk}. Deleting it loses them.`,
        action: 'Delete anyway',
      });
      if (!yes) return false;
      id = toast.loading(removingLabel);
      mark(cwd, true);
      await removeWorktree(projectId, cwd, true);
    }
    toast.success(`Removed ${label}`, { id });
    return true;
  } catch (e) {
    toast.error(e, { id });
    return false;
  } finally {
    mark(cwd, false);
  }
}

/** For the archive toast: removes worktrees left with no open session. */
export async function removeEmptied(refs: readonly WorkspaceRef[]) {
  for (const { projectId, cwd } of refs) {
    const label = cwd.split('/').filter(Boolean).pop() ?? cwd;
    await removeWorktreeAsking(projectId, cwd, label);
  }
}
