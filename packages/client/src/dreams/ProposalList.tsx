import { For, Show, createMemo } from 'solid-js';

import type { DreamProposal } from '@bica/shared/protocol';
import { useProjects } from '../projects/projects';
import Empty from '../ui/Empty';
import { MoonIcon } from '../ui/icons';
import { useSettings } from '../settings';
import ProposalActions from './ProposalActions';
import ProposalMeta from './ProposalMeta';
import { proposalHref, useProposals } from './dreams';

type Section = { key: string; name: string; list: DreamProposal[] };

/** Every waiting proposal, a section per project and one for you. */
export default function ProposalList() {
  const proposals = useProposals();
  const projects = useProjects();
  const settings = useSettings();
  const sections = createMemo(
    () => {
      const byTarget = new Map<string, DreamProposal[]>();
      for (const p of proposals())
        byTarget.set(p.target, [...(byTarget.get(p.target) ?? []), p]);
      const out: Section[] = [];
      for (const project of projects()) {
        const key = `project:${project.id}`;
        const list = byTarget.get(key);
        if (list) out.push({ key, name: project.name, list });
        byTarget.delete(key);
      }
      const mine = byTarget.get('user');
      byTarget.delete('user');
      for (const [key, list] of byTarget)
        out.push({ key, name: 'A removed project', list });
      if (mine) out.push({ key: 'user', name: 'You', list: mine });
      return out;
    },
    { name: 'proposalSections' },
  );
  return (
    <Show
      when={proposals().length}
      fallback={
        <Empty icon={<MoonIcon />} title="Nothing to review">
          {settings().dreams
            ? "Each night's dreams leave their proposals here: small changes to a project's instructions, or to your own."
            : 'Turn on Dream every night in Settings, and each night leaves small changes to review here.'}
        </Empty>
      }
    >
      <div class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
        <div class="chat-column flex flex-col gap-6 pt-2 pb-[max(--spacing(8),env(safe-area-inset-bottom))]">
          <For each={sections()} keyed={(s) => s.key}>
            {(s) => (
              <section class="flex flex-col">
                <h2 class="flex h-6 items-center gap-1.5 text-meta font-medium text-muted">
                  <span class="truncate">{s().name}</span>
                  <span class="font-normal tabular-nums opacity-70">
                    {s().list.length}
                  </span>
                  <span class="h-px min-w-4 flex-1 bg-line" />
                </h2>
                <ul class="flex flex-col">
                  <For each={s().list} keyed={(p) => p.id}>
                    {(p) => <Row p={p()} />}
                  </For>
                </ul>
              </section>
            )}
          </For>
        </div>
      </div>
    </Show>
  );
}

function Row(props: { p: DreamProposal }) {
  return (
    <li class="-mx-2.5 flex flex-col gap-2 rounded-lg px-2.5 py-2.5 sm:flex-row sm:items-start sm:gap-3">
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <a
          href={proposalHref(props.p.id)}
          class="font-semibold [overflow-wrap:anywhere] hover:underline hover:decoration-line hover:underline-offset-2"
        >
          {props.p.message}
        </a>
        <Show when={props.p.why}>
          <span class="line-clamp-3 text-muted [overflow-wrap:anywhere]">
            {props.p.why}
          </span>
        </Show>
        <ProposalMeta p={props.p} />
      </span>
      <ProposalActions p={props.p} />
    </li>
  );
}
