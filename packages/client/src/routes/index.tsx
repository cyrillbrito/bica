import { useNavigate } from '@solidjs/router';
import { createEffect } from 'solid-js';

import TopBar from '../app/TopBar';
import { paths } from '../router';
import NewSession from '../sessions/NewSession';
import { setupLeft } from '../setup/setup-left';
import { useLiveTopic } from '../socket/socket';

export default function Home() {
  const navigate = useNavigate();
  // Live: a copy saved before a provider was connected would open the setup.
  const accounts = useLiveTopic('accounts', () => ({}));
  // Nothing runs without a provider, so a new user starts in the setup.
  createEffect(
    () => !accounts().accounts.some((a) => a.status && !a.tool) && !setupLeft(),
    (fresh) => {
      if (fresh) navigate(paths.setup(), { replace: true });
    },
  );
  return (
    <>
      <TopBar bare />
      <NewSession starters />
    </>
  );
}
