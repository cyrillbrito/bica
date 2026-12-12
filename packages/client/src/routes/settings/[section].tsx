import type { RouteProps } from '@solidjs/router';

import SettingsPage from '../../app/settings/SettingsPage';

export default function SettingsSection(
  props: RouteProps<'/settings/:section'>,
) {
  return <SettingsPage section={props.params.section} />;
}
