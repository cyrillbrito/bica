import { Show } from 'solid-js';

import type { DreamProposal } from '@bica/shared/protocol';
import { outsideFileHref } from '../files/files';
import { paths } from '../router';
import { Badge } from '@bica/ui/badge/Badge';
import { nightWords, placeWords } from './dreams';

const LINK =
  'text-fg underline decoration-line-strong underline-offset-2 hover:decoration-fg';

/** The line under a proposal: its night, where it applies, and the dream's session and log. */
export default function ProposalMeta(props: { p: DreamProposal }) {
  return (
    <span class="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-meta text-muted">
      <Show when={props.p.status === 'conflicting'}>
        <Badge
          variant="caption"
          color="yellow"
          title="The files changed since, so it no longer applies. Dismiss it; a later dream may propose it again."
        >
          No longer applies
        </Badge>
      </Show>
      <span>
        {nightWords(props.p.night)} · on{' '}
        <span class="font-mono">{placeWords(props.p)}</span>
      </span>
      <span aria-hidden="true">·</span>
      <a href={paths.s(props.p.session)()} class={LINK}>
        Session
      </a>
      <span aria-hidden="true">·</span>
      <a href={outsideFileHref(props.p.session, props.p.log)} class={LINK}>
        Log
      </a>
    </span>
  );
}
