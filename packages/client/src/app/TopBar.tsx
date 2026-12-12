import type { JSX } from '@solidjs/web';

import NextTopBar from './next/NextTopBar';

export default function TopBar(props: {
  children?: JSX.Element;
  // Right-aligned, before the files toggle, e.g. the context meter.
  actions?: JSX.Element;
  // The page draws its own title, so the bar shows just on the phone or
  // with the sidebar hidden.
  bare?: boolean;
}) {
  return (
    <NextTopBar actions={props.actions} bare={props.bare}>
      {props.children}
    </NextTopBar>
  );
}
