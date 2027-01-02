// Worktrees: made for a session, removed once its work is merged or done.
import { existsSync } from 'node:fs';

import type { PullRequest, WorkspaceRef } from '@bica/shared/protocol';
import * as git from '../git/commands';
import { removePinsIn } from '../pins/pins';
import { archive } from '../sessions/meta';
import { named } from '../sessions/read';
import { listSessions } from '../sessions/store';
import { closeRexSessions } from '../terminals/terminals';
import { copyIgnored } from './copy-ignored';
import { moveToTrash } from './trash';
import { isBusy } from '@bica/shared/status';
import {
  CHATS_ID,
  forgetProject,
  getProject,
  refreshProjects,
  slugify,
} from './projects';

// One at a time: sessions started together often begin with the same words, so
// they would pick the same branch, and git can fail on a worktree that another
// command is still writing.
let last: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => Promise<T>) {
  const turn = last.then(work);
  last = turn.catch(() => {});
  return turn;
}

/**
 * A new worktree for a session: its own branch from the freshly fetched
 * default branch, or the local one when it is ahead, in a sibling folder
 * like `../shop-sidebar-resize`, with the main folder's ignored files
 * cloned in. Its path, and a warning when the fetch failed or the main
 * folder's files are in no commit yet.
 */
export async function createWorktree(projectId: string, title: string) {
  const project = await getProject(projectId);
  if (!project.git) throw new Error(`${project.name} is not a git repo`);
  // The folder already says the project: `shop-ui-polish`, not
  // `shop-shop-ui-polish`.
  const prefix = `${slugify(project.name, '')}-`;
  let slug = slugify(title, 'session');
  if (slug.startsWith(prefix) && slug.length > prefix.length)
    slug = slug.slice(prefix.length);
  // No origin: start from what is checked out locally.
  let base = 'HEAD';
  let warning: string | undefined;
  const tracked = await git.originDefault(project.path);
  if (tracked) {
    base = tracked;
    const local = tracked.replace(/^origin\//, '');
    // A fetch normally takes a second or two; the session shouldn't wait
    // long on a remote that is down.
    await git.fetchBranch(project.path, 'origin', local, 10_000).catch((e) => {
      warning = `Couldn't fetch ${local}: ${fetchProblem(e)}. The worktree starts from the last fetched copy.`;
    });
    // Work merged locally but not pushed yet counts: new sessions start on it.
    if (await git.isAncestor(project.path, base, local)) base = local;
  }
  const taken = async (name: string) =>
    existsSync(`${project.path}-${name}`) ||
    (await git.hasBranch(project.path, name));
  const path = await inTurn(async () => {
    let branch = slug;
    for (let i = 2; await taken(branch); i++) branch = `${slug}-${i}`;
    const path = `${project.path}-${branch}`;
    try {
      // A new project has no commit to branch from. An empty one gives its
      // branches a shared start: git refuses to merge those that have none.
      if (!tracked && !(await git.head(project.path))) {
        await git.commitEmptyRoot(project.path);
        if ((await git.changedPaths(project.path)).length)
          warning = `The worktree starts without ${project.name}'s files, because they aren't committed yet.`;
      }
      // No tracking: the branch pushes to its own name, not to main.
      await git.addWorktree(project.path, { path, branch, base });
    } catch (e) {
      throw new Error(`Couldn't make the worktree: ${gitSaid(e)}`);
    }
    return path;
  });
  await copyIgnored(project.path, path).catch((e) =>
    console.warn(`Copying ignored files into ${path} failed:`, e),
  );
  await inTurn(refreshProjects);
  return { path, warning };
}

function gitSaid(e: unknown) {
  return (e instanceof Error ? e.message : String(e)).replace(/^fatal: /, '');
}

function fetchProblem(e: unknown) {
  const said = gitSaid(e);
  if (
    /could not read (username|password)|authentication failed|permission denied/i.test(
      said,
    )
  )
    return 'origin needs a sign-in';
  if (e instanceof git.NoAnswer) return 'origin is not answering';
  return said.split('\n')[0];
}

/** What removing a worktree would lose, in words; null: nothing. */
async function worktreeRisk(path: string, pr: PullRequest | null) {
  const changed = await git.changedPaths(path);
  if (changed.length)
    return `${changed.length} uncommitted file${changed.length > 1 ? 's' : ''}`;
  // Squash merges leave the commits out of main, and the merged branch is
  // often deleted on the remote, so the PR's head is the other proof.
  const head = await git.head(path);
  if (head && pr?.head === head) return null;
  // Merged into a local branch, say `main`, but not pushed: still safe.
  const unsaved = await git.commitsOnlyHere(
    path,
    await git.currentBranch(path),
  );
  if (unsaved)
    return `${unsaved} commit${unsaved > 1 ? 's' : ''} on no other branch, local or pushed`;
  return null;
}

/**
 * Removes a worktree: its sessions archived, terminals closed, folder and
 * local branch gone. Without force, returns what would be lost instead.
 */
export async function removeWorktree(
  projectId: string,
  cwd: string,
  force: boolean,
) {
  const project = await getProject(projectId);
  const w = project.workspaces.find((w) => w.path === cwd && !w.main);
  if (!w) throw new Error(`${cwd} is not a worktree of ${project.name}`);
  if (!force) {
    const risk = await worktreeRisk(cwd, w.pr);
    if (risk) return risk;
  }
  const here = (await listSessions()).filter((s) => s.cwd === cwd);
  if (here.some((s) => isBusy(s.status)))
    throw new Error('A session there is still running');
  await archive(
    here.map((s) => s.id),
    { branch: w.branch, pr: w.pr },
  );
  // Its Rex session goes too, with every terminal in it.
  await closeRexSessions(cwd);
  await git.unlockWorktree(project.path, cwd).catch(() => {});
  if (await moveToTrash(cwd)) await git.pruneWorktrees(project.path);
  else await git.removeWorktree(project.path, cwd);
  if (w.branch) await git.deleteBranch(project.path, w.branch).catch(() => {});
  await removePinsIn(projectId, cwd);
  await refreshProjects();
  return null;
}

/**
 * Takes a project out of Bica: archives its open sessions, closes its
 * terminals, and drops its pins. Its folder and worktrees stay on disk, so adding the folder
 * again brings it back. Returns what it was.
 */
export async function removeProject(id: string) {
  const project = await getProject(id);
  if (project.id === CHATS_ID || project.bot)
    throw new Error(`${project.name} can't be removed`);
  const open = (await listSessions()).filter(
    (s) => s.projectId === id && !s.archivedAt,
  );
  if (open.some((s) => isBusy(s.status)))
    throw new Error(`A session in ${project.name} is still running`);
  await archive(open.map((s) => s.id));
  for (const w of project.workspaces) await closeRexSessions(w.path);
  await removePinsIn(id);
  await forgetProject(id);
  return project;
}

/**
 * The worktree an archived session left with no open session, so the user
 * can be offered to remove it; null: none.
 */
export async function emptiedWorktree(
  id: string,
): Promise<WorkspaceRef | null> {
  const all = await listSessions();
  const s = all.find((s) => s.id === id);
  if (!s?.cwd || !s.projectId) return null;
  if (all.some((o) => o.cwd === s.cwd && !o.archivedAt)) return null;
  const project = await getProject(s.projectId).catch(() => null);
  if (!project?.workspaces.some((w) => w.path === s.cwd && !w.main))
    return null;
  return { projectId: s.projectId, cwd: s.cwd };
}

/**
 * Archives a session, then with `worktree` removes its worktree too, unless
 * another open session works there or something would be lost. Returns what
 * happened to the worktree, '' when not asked.
 */
export async function archiveWithWorktree(id: string, worktree: boolean) {
  await archive([id]);
  const all = await listSessions();
  const s = all.find((o) => o.id === id);
  if (!worktree || !s?.cwd || !s.projectId) return '';
  const project = await getProject(s.projectId);
  if (!project.workspaces.some((w) => w.path === s.cwd && !w.main))
    return `Its folder ${s.cwd} isn't a worktree, so it stays.`;
  const others = all.filter((o) => o.cwd === s.cwd && !o.archivedAt);
  if (others.length)
    return `Kept the worktree: ${others.map(named).join(', ')} still works there.`;
  const risk = await removeWorktree(s.projectId, s.cwd, false);
  return risk
    ? `Kept the worktree ${s.cwd}: it has ${risk}.`
    : `Removed its worktree ${s.cwd} and its branch.`;
}
