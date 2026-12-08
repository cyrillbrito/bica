import { rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { DreamProposal } from '@bica/shared/protocol';
import * as git from '../git/commands';
import { live } from '../live';
import { listProjects } from '../projects/projects';
import { BICA_HOME, jsonFile } from '../storage';
import { track } from '../telemetry/telemetry';

// Proposals: what project dreams and the user's dream suggest, one patch
// each, kept in the data folder until the user applies or dismisses them
// on the Dreams page (docs/dreams.md).

const file = jsonFile<DreamProposal[]>('dreams/proposals.json', {
  initial: () => [],
});

// How many decided proposals the next dream hears of, the newest.
const PAST = 30;

const feed = live(async () => {
  await recheck();
  return open();
});

function open() {
  return file
    .read()
    .filter((p) => p.status === 'pending' || p.status === 'conflicting');
}

export const watchProposals = feed.watch;

/** A target's proposals for its next dream's prompt, a line each. */
export function pastProposals(target: string) {
  const mine = file.read().filter((p) => p.target === target);
  const waiting = mine.filter((p) => p.status === 'pending');
  const decided = mine.filter((p) => p.status !== 'pending').slice(-PAST);
  const verdict = {
    pending: 'pending, not reviewed yet',
    applied: 'accepted',
    dismissed: 'rejected',
    conflicting: 'no longer applies, so it was set aside',
  };
  return [...waiting, ...decided].map(
    (p) => `"${p.message}" (${p.night}): ${verdict[p.status]}. ${p.why}`,
  );
}

/** Writes `patch` to a temporary file for git to read. */
async function withPatch<T>(patch: string, use: (path: string) => Promise<T>) {
  const path = join(tmpdir(), `bica-${crypto.randomUUID()}.patch`);
  await writeFile(path, patch);
  try {
    return await use(path);
  } finally {
    await rm(path, { force: true });
  }
}

/** Every path a patch touches, both sides of a rename. */
function pathsOf(patch: string) {
  const found = new Set<string>();
  for (const m of patch.matchAll(
    /^(?:(?:---|\+\+\+) [ab]\/|rename (?:from|to) )(.+)$/gm,
  ))
    found.add(m[1]!);
  return [...found];
}

/**
 * Turns the commits a dream made in its copy since `base` into proposals,
 * one per commit. A commit that doesn't apply alone on `base` builds on the
 * one before, so it joins that proposal.
 */
export async function collect(
  cwd: string,
  base: string,
  from: Pick<DreamProposal, 'target' | 'night' | 'session' | 'log' | 'base'>,
) {
  const fitsBase = (patch: string) =>
    withPatch(patch, (f) => git.patchFitsRef(cwd, base, f));
  const runs: { first: string; last: string; message: string; why: string }[] =
    [];
  for (const c of await git.commitsAfter(cwd, base)) {
    const alone = await git.diffBetween(cwd, `${c.hash}^`, c.hash);
    if (!alone.trim()) continue;
    const last = runs.at(-1);
    if (!last || (await fitsBase(alone)) === 'applies')
      runs.push({
        first: c.hash,
        last: c.hash,
        message: c.subject,
        why: c.body,
      });
    else {
      last.last = c.hash;
      last.why = [last.why, c.body].filter(Boolean).join(' ');
    }
  }
  const made: DreamProposal[] = [];
  for (const r of runs) {
    const patch = await git.diffBetween(cwd, `${r.first}^`, r.last);
    if ((await fitsBase(patch)) !== 'applies') {
      console.warn(`[dreams] ${from.target}: "${r.message}" doesn't apply`);
      continue;
    }
    made.push({
      id: crypto.randomUUID().slice(0, 8),
      ...from,
      message: r.message,
      why: r.why,
      patch,
      status: 'pending',
    });
  }
  if (made.length) {
    await file.update((list) => void list.push(...made));
    await feed.refresh();
  }
  return made;
}

/**
 * Where a proposal applies: a project's main folder and its default branch,
 * or ~/.bica for the user's. Null: its project is gone.
 */
async function placeOf(p: DreamProposal) {
  if (p.target === 'user') return { dir: BICA_HOME, base: undefined };
  const id = p.target.replace(/^project:/, '');
  const project = (await listProjects()).find((o) => o.id === id);
  return project ? { dir: project.path, base: p.base } : null;
}

async function fits(p: DreamProposal) {
  const place = await placeOf(p);
  if (!place) return 'conflicts' as const;
  return withPatch(p.patch, (f) =>
    place.base
      ? git.patchFitsRef(place.dir, place.base, f)
      : git.patchFitsFolder(place.dir, f),
  );
}

/**
 * Checks each pending proposal, or `target`'s, against what it applies to
 * now: one already there was applied by hand, and one that no longer
 * applies is conflicting.
 */
export async function recheck(target?: string) {
  const pending = file
    .read()
    .filter((p) => p.status === 'pending' && (!target || p.target === target));
  const changed = new Map<string, DreamProposal['status']>();
  for (const p of pending) {
    const fit = await fits(p).catch(() => 'applies' as const);
    if (fit !== 'applies')
      changed.set(p.id, fit === 'in' ? 'applied' : 'conflicting');
  }
  if (!changed.size) return;
  await file.update((list) => {
    for (const p of list) {
      const status = changed.get(p.id);
      if (status) Object.assign(p, { status, decidedAt: Date.now() });
    }
  });
}

function find(id: string) {
  const p = file.read().find((o) => o.id === id);
  if (!p) throw new Error(`No proposal ${id}`);
  return p;
}

async function decide(id: string, status: DreamProposal['status']) {
  await file.update((list) => {
    const p = list.find((o) => o.id === id);
    if (p) Object.assign(p, { status, decidedAt: Date.now() });
  });
  await feed.refresh();
}

/**
 * Applies a pending proposal: in a project, committed alone with its
 * message on the default branch in the main folder; in ~/.bica, to the
 * files. Never pushes. Throws why it can't.
 */
export async function applyProposal(id: string) {
  const p = find(id);
  if (p.status !== 'pending')
    throw new Error(`This proposal is ${p.status}, so it can't be applied`);
  const place = await placeOf(p);
  if (!place) throw new Error('Its project is gone');
  const fit = await fits(p);
  if (fit !== 'applies') {
    await decide(id, fit === 'in' ? 'applied' : 'conflicting');
    throw new Error(
      fit === 'in'
        ? 'Its change is already there'
        : `It no longer applies to ${p.base ?? '~/.bica'}`,
    );
  }
  await withPatch(p.patch, async (f) => {
    if (!place.base) return git.applyToFolder(place.dir, f);
    const branch = await git.currentBranch(place.dir);
    if (branch !== place.base)
      throw new Error(
        `The main folder is on ${branch ?? 'a detached HEAD'}, not ${place.base}`,
      );
    const paths = pathsOf(p.patch);
    const dirty = await git.dirtyAmong(place.dir, paths);
    if (dirty.length)
      throw new Error(`Uncommitted changes in ${dirty.join(', ')}`);
    await git.applyAndCommit(
      place.dir,
      f,
      paths,
      p.why ? `${p.message}\n\n${p.why}` : p.message,
    );
  });
  await decide(id, 'applied');
  track('dream_proposal_review', {
    target_kind: p.target === 'user' ? 'user' : 'project',
    decision: 'apply',
  });
}

/** Records a proposal as rejected, so later dreams don't propose it again. */
export async function dismissProposal(id: string) {
  const p = find(id);
  await decide(id, 'dismissed');
  track('dream_proposal_review', {
    target_kind: p.target === 'user' ? 'user' : 'project',
    decision: 'dismiss',
  });
}
