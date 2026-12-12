import { Button } from '../button/Button';
import Empty from '../empty/Empty';
import { AlertIcon, RefreshIcon } from '../icons/icons';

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
      <span class="break-words">
        {props.error instanceof Error
          ? props.error.message
          : String(props.error)}
      </span>
    </Empty>
  );
}
