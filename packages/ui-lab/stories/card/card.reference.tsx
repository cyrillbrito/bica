import { Button } from '@/components/base/buttons/button';

// BoardUI's card recipe, with the auth card's padding and header.
export function Settings() {
  return (
    <div>
      <section className="flex w-96 max-w-full min-w-0 flex-col gap-6 rounded-3xl border border-border-button-default bg-background-primary-default p-6">
        <header className="flex min-w-0 items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h3 className="text-title-2-medium text-text-primary">
              Notifications
            </h3>
            <p className="text-body-regular text-text-secondary">
              What reaches your phone while you're away.
            </p>
          </div>
        </header>
        <p className="text-body-regular text-text-primary">
          Sessions that finish or ask a question send a notification.
        </p>
        <footer className="-mx-6 -mb-6 flex items-center justify-end gap-2 border-t border-separator-border px-6 py-4">
          <Button variant="secondary">Reset</Button>
          <Button>Save</Button>
        </footer>
      </section>
    </div>
  );
}
