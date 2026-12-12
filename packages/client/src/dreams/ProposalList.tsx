import { For, Show, createMemo } from 'solid-js';

import type { DreamProposal } from '@bica/shared/protocol';
import { useProjects } from '../projects/projects';
import { buttonClass } from '@bica/ui/button/Button';
import { paths } from '../router';
import Empty from '@bica/ui/empty/Empty';
import { MoonIcon } from '@bica/ui/icons/icons';
import { listClass, rowClass } from '@bica/ui/list/List';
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
        <Empty
          class="py-12"
          icon={<MoonIcon />}
          title={settings().dreams ? 'Nothing to review' : 'Dreams are off'}
          action={
            settings().dreams ? undefined : (
              <a
                href={paths.settings('dreams')()}
                class={buttonClass({
                  plain: true,
                  variant: 'secondary',
                  size: 'small',
                })}
              >
                <span class="px-0.5">Turn on in Settings</span>
              </a>
            )
          }
        >
          {settings().dreams
            ? 'Tonight’s proposals show up here, to apply or dismiss.'
            : 'Turn them on, and each morning brings a few small fixes to review here.'}
        </Empty>
      }
    >
      <For each={sections()} keyed={(s) => s.key}>
        {(s) => (
          <section class="flex flex-col gap-2">
            <h2 class="flex items-center gap-1.5 px-1 text-meta font-medium text-muted">
              <span class="truncate">{s().name}</span>
              <span class="font-normal tabular-nums">{s().list.length}</span>
            </h2>
            <ul class={listClass}>
              <For each={s().list} keyed={(p) => p.id}>
                {(p) => <Row p={p()} />}
              </For>
            </ul>
          </section>
        )}
      </For>
    </Show>
  );
}

function Row(props: { p: DreamProposal }) {
  return (
    <li class={[rowClass, 'items-start max-sm:flex-col max-sm:items-stretch']}>
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <a
          href={proposalHref(props.p.id)}
          class="text-ui font-medium [overflow-wrap:anywhere] hover:underline hover:decoration-line-strong hover:underline-offset-2"
        >
          {props.p.message}
        </a>
        <Show when={props.p.why}>
          <span class="line-clamp-3 text-ui text-muted [overflow-wrap:anywhere]">
            {props.p.why}
          </span>
        </Show>
        <ProposalMeta p={props.p} />
      </span>
      <ProposalActions p={props.p} />
    </li>
  );
}
