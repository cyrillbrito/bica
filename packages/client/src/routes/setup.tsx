import { Title } from '@solidjs/meta';

import { dragRegion } from '../app/WindowBar';
import Setup from '../setup/Setup';
import { inMacApp } from '../ui/layout';

/** The first run: a provider, web search, and a project (docs/setup.md). */
export default function SetupPage() {
  return (
    <>
      <Title>Set up Bica</Title>
      <div
        {...(inMacApp ? dragRegion : {})}
        class="h-[env(safe-area-inset-top)] shrink-0 mac:h-11"
      />
      <Setup />
    </>
  );
}
