import { Title } from '@solidjs/meta';
import { useLocation } from '@solidjs/router';

import TopBar from '../app/TopBar';
import { pathFromSearch } from '../files/files';
import OutsideFile from '../files/OutsideFile';

/** A file outside every workspace on its own page, at `?path=` (docs/files.md). */
export default function FilePage() {
  const location = useLocation();
  const path = () => pathFromSearch(location.search);
  const name = () => path().split('/').pop();
  return (
    <>
      <Title>{name()}</Title>
      <TopBar>
        <h1 class="font-semibold">{name()}</h1>
      </TopBar>
      <div class="flex min-h-0 flex-1 flex-col border-t border-line">
        <OutsideFile path={path()} />
      </div>
    </>
  );
}
