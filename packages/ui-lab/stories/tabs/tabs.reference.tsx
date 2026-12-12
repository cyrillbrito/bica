import { useState } from 'react';
import { RiGlobalLine, RiGitCommitLine } from '@remixicon/react';
import { PillTab, PillTabList } from '@/components/base/tabs/pill-tab';
import { Force } from '../../reference/Force';

function Pair(props: {
  label: string;
  variant?: 'blue' | 'gray';
  force?: 'hover' | 'focus';
  forceOn?: number;
  icons?: boolean;
  tabs?: string[];
}) {
  const tabs = props.tabs ?? ['Changes', 'Browser'];
  const [picked, setPicked] = useState(tabs[0]);
  const icons = [RiGitCommitLine, RiGlobalLine];
  return (
    <PillTabList aria-label={props.label}>
      {tabs.map((t, i) => {
        const tab = (
          <PillTab
            key={t}
            variant={props.variant}
            icon={props.icons === false ? undefined : icons[i]}
            isSelected={picked === t}
            onSelect={() => setPicked(t)}
          >
            {t}
          </PillTab>
        );
        return props.force && props.forceOn === i ? (
          <Force key={t} state={props.force}>
            {tab}
          </Force>
        ) : (
          tab
        );
      })}
    </PillTabList>
  );
}

export function States() {
  return (
    <div className="flex flex-col items-start gap-3">
      <Pair label="Rest" />
      <Pair label="Hover" force="hover" forceOn={1} />
      <Pair label="Focus" force="focus" forceOn={0} />
    </div>
  );
}

export function Variants() {
  return (
    <div className="flex flex-col items-start gap-3">
      <Pair label="Blue" variant="blue" />
      <Pair
        label="Gray"
        variant="gray"
        icons={false}
        tabs={['All', 'Connected', 'Available']}
        force="hover"
        forceOn={2}
      />
    </div>
  );
}
