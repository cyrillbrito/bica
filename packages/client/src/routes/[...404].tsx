import { Title } from '@solidjs/meta';

import { buttonClass } from '@bica/ui/button/Button';
import { SearchIcon } from '@bica/ui/icons/icons';
import TopBar from '../app/TopBar';
import { paths } from '../router';
import Empty from '../ui/Empty';

export default function NotFound() {
  return (
    <>
      <Title>Page not found</Title>
      <TopBar />
      <Empty
        icon={<SearchIcon />}
        title="Page not found"
        action={
          <a
            href={paths()}
            class={buttonClass({ variant: 'secondary', size: 'small' })}
          >
            <span class="px-0.5">Go home</span>
          </a>
        }
      >
        The link is old or mistyped.
      </Empty>
    </>
  );
}
