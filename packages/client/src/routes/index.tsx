import { useNavigate } from '@solidjs/router';
import { createEffect } from 'solid-js';

import { paths } from '../router';
import NewSession from '../sessions/NewSession';
import { setupLeft } from '../setup/setup-left';
import { useTopicWhenReady } from '../socket/socket';

export default function Home() {
  const navigate = useNavigate();
  const accounts = useTopicWhenReady('accounts', () => ({}));
  // Nothing runs without a provider, so a new user starts in the setup.
  createEffect(
    () => {
      const list = accounts()?.accounts;
      return !!list && !list.some((a) => a.status && !a.tool) && !setupLeft();
    },
    (fresh) => {
      if (fresh) navigate(paths.setup(), { replace: true });
    },
  );
  return <NewSession starters />;
}
