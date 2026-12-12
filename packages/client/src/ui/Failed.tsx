import { Button } from '@bica/ui/button/Button';
import Empty from './Empty';
import { errorText } from './errors';
import { AlertIcon, RefreshIcon } from '@bica/ui/icons/icons';

/** What an error boundary shows: the reason, quietly, in place of the area. */
export default function Failed(props: { error: unknown }) {
  return (
    <Empty
      danger
      icon={<AlertIcon />}
      title="Something went wrong"
      action={
        <Button
          size="compact"
          variant="secondary"
          onClick={() => location.reload()}
        >
          <RefreshIcon /> Reload
        </Button>
      }
    >
      <span class="break-words">{errorText(props.error)}</span>
    </Empty>
  );
}
