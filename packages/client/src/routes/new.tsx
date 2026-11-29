import { Title } from '@solidjs/meta';

import NewSession from '../app/next/NewSession';
import { isNext } from '../app/next/mode';
import Home from '.';

// The layout spike's own page for starting a session; the current layout
// starts them on Home.
export default function New() {
  return isNext() ? (
    <>
      <Title>New session · Bica</Title>
      <NewSession />
    </>
  ) : (
    <Home />
  );
}
