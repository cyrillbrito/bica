import { Button } from '@bica/ui/button/Button';
import { MoreIcon } from '@bica/ui/icons/icons';
import { Switch } from '@bica/ui/switch/Switch';
import { Card, CardFooter, CardHeader } from '@bica/ui/card/Card';

export function Settings() {
  return (
    <div>
      <Card class="w-96 max-w-full">
        <CardHeader
          title="Notifications"
          description="What reaches your phone while you're away."
        />
        <p class="text-body-regular text-fg">
          Sessions that finish or ask a question send a notification.
        </p>
        <CardFooter>
          <Button variant="secondary">Reset</Button>
          <Button>Save</Button>
        </CardFooter>
      </Card>
    </div>
  );
}

/** Ours only: an action at the end of the header, and controls inside. */
export function WithAction() {
  return (
    <Card class="w-96 max-w-full">
      <CardHeader
        title="Notifications"
        description="What reaches your phone while you're away."
        action={
          <Button
            variant="ghost"
            size="small"
            square
            icon={MoreIcon}
            aria-label="More"
          />
        }
      />
      <div class="flex flex-col gap-3">
        <Switch defaultChecked>When a session finishes</Switch>
        <Switch>When a session asks a question</Switch>
      </div>
    </Card>
  );
}
