import { toast } from '@bica/ui/toast/Toast';
import { pageOf, paths } from '../router';
import type { WorkspaceRef } from '@bica/shared/protocol';
import { request, useTopic } from '../socket/socket';
import { artifactHref } from '../artifacts/artifacts';

/** What the main area shows: a file, or one side of a git change. */
export type View = 'file' | 'staged' | 'changes';

export function useFiles(ref: () => WorkspaceRef) {
  return useTopic('files', ref);
}

/** On the dev machine, so it only helps when you sit at it. */
export function openInEditor(ref: WorkspaceRef, path?: string) {
  return request('editor.open', { ...ref, path }).catch((e: unknown) =>
    toast.error(e),
  );
}

export function openPath(path: string, cwd?: string, reveal?: boolean) {
  return request('path.open', { path, cwd, reveal }).catch((e: unknown) =>
    toast.error(e),
  );
}

/**
 * Shows a path from a chat message in Bica, so it works away from the dev
 * machine too: a file on its workspace page. Files outside every workspace
 * open over the chat on a session page, and on their own page elsewhere.
 */
export async function showPath(
  path: string,
  cwd: string | undefined,
  navigate: (href: string) => void,
) {
  const found = await request('path.find', { path, cwd }).catch(
    (e: unknown) => void toast.error(e),
  );
  if (!found) return;
  const { workspace } = found;
  const page = pageOf(location);
  if (!workspace && found.artifact) navigate(artifactHref(found.artifact));
  else if (workspace) {
    const open: Open = { path: found.path, view: 'file' };
    navigate(workspaceHref(workspace, found.folder ? undefined : open));
  } else if (found.url && page.kind === 's') {
    navigate(outsideFileHref(page.id, found.path));
  } else if (found.url) navigate(fileHref(found.path));
  else
    toast(
      { title: 'A folder outside every workspace', description: found.path },
      {
        action: {
          label: 'Show in Finder',
          onClick: () => void openPath(found.path),
        },
      },
    );
}

/** Whether a path from a chat message is on the dev machine. */
export function pathExists(path: string, cwd?: string) {
  return request('path.find', { path, cwd }).then(
    () => true,
    () => false,
  );
}

/** A URL that serves the file at a path from a chat message, for an hour. */
export async function fileUrl(path: string, cwd?: string) {
  const {
    workspace,
    path: file,
    url,
  } = await request('path.find', {
    path,
    cwd,
  });
  return workspace ? request('file.link', { ...workspace, path: file }) : url;
}

/** Saves a workspace file through the browser, at any size. */
export async function downloadFile(ref: WorkspaceRef, path: string) {
  try {
    const link = document.createElement('a');
    link.href = `${await request('file.link', { ...ref, path })}?download`;
    link.download = '';
    link.click();
  } catch (e) {
    toast.error(e);
  }
}

export function readFile(ref: WorkspaceRef, path: string) {
  return request('file.read', { ...ref, path });
}

export function workspaceHref(ref: WorkspaceRef, open?: Open) {
  const q = new URLSearchParams({ w: ref.cwd });
  if (open) setOpen(q, open);
  return `${String(paths.p(ref.projectId))}?${q}`;
}

export type Open = { path: string; view: View };

export function sameOpen(a?: Open, b?: Open) {
  return a?.path === b?.path && a?.view === b?.view;
}

function setOpen(q: URLSearchParams, open: Open) {
  q.set(open.view === 'file' ? 'f' : 'd', open.path);
  if (open.view !== 'file') q.set('s', open.view);
}

/** A session page with a file outside every workspace open over its chat. */
export function outsideFileHref(id: string, path: string) {
  return `${String(paths.s(id))}?${new URLSearchParams({ x: path })}`;
}

/** A file outside every workspace on its own page (routes/file.tsx). */
export function fileHref(path: string) {
  return `${paths.file()}?${new URLSearchParams({ path })}`;
}

export function pathFromSearch(search: string) {
  return new URLSearchParams(search).get('path') ?? '';
}

export function outsideFromSearch(search: string) {
  return new URLSearchParams(search).get('x') ?? undefined;
}

/**
 * The file open on a workspace page: ?f=path, or ?d=path&s=staged|changes.
 */
export function openFromSearch(search: string) {
  const q = new URLSearchParams(search);
  const file = q.get('f');
  if (file) return { path: file, view: 'file' as View };
  const path = q.get('d');
  if (!path) return undefined;
  const s = q.get('s');
  const view: View = s === 'staged' ? s : 'changes';
  return { path, view };
}
