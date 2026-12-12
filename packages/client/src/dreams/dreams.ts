import type { DreamProposal } from '@bica/shared/protocol';
import { paths } from '../router';
import { request, useTopic } from '../socket/socket';

// Dreams (docs/dreams.md): the proposals waiting on the Dreams page, and
// the calls that decide them.

export function useProposals() {
  return useTopic('dreams', () => ({}));
}

export function applyProposal(id: string) {
  return request('dream.apply', { id });
}

export function dismissProposal(id: string) {
  return request('dream.dismiss', { id });
}

export function proposalHref(id: string) {
  return paths.dreams(id)();
}

/** A night, `YYYY-MM-DD`, as a short local date: "Dec 7". */
export function nightWords(night: string) {
  return new Date(`${night}T00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function placeWords(p: DreamProposal) {
  return p.base ?? '~/.bica';
}
