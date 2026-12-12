import type { WorkspaceItem } from './protocol';

/**
 * What makes two items the same row: a file whatever its view, a commit
 * whatever file of it is open.
 */
export function itemKey(i: WorkspaceItem) {
  const what =
    i.kind === 'file' ? `f:${i.path}` : `c:${i.repo ?? ''}:${i.hash}`;
  return `${i.projectId}\0${i.cwd}\0${what}`;
}
