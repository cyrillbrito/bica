import { For } from 'solid-js';

import { buttonClass, buttonLabelClass } from '@bica/ui/button/Button';
import { ErrorWarningFillIcon } from '@bica/ui/icons/icons';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from '@bica/ui/dialog/Dialog';

const PARAGRAPHS = [
  'A bot is a long-lived agent with its own home, its own workspace, and one session that gets work done through others.',
  'It keeps notes in memory files, so it remembers what it learned between days, and it tidies them on its own.',
  'It can watch other sessions, hear when they finish, and start new ones when a task needs its own worktree.',
  'Schedules wake it for routines, such as a morning check of the inbox or a weekly review of open pull requests.',
  'Connected apps give it tools beyond the repo, and every action that changes something waits for your approval.',
  'You can talk to it by voice, hand a call over to it, and pick up from the phone where you left off.',
];

export function Open() {
  return (
    <Dialog defaultOpen presentation="dialog">
      <DialogTrigger class={buttonClass()}>
        <span class={buttonLabelClass()}>New bot</span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader
          title="New bot"
          description="A long-lived agent with its own home and workspace."
        />
        <DialogBody>
          It gets its own workspace and keeps working after you close this page.
        </DialogBody>
        <DialogFooter>
          <DialogClose class={buttonClass({ variant: 'secondary' })}>
            <span class={buttonLabelClass()}>Cancel</span>
          </DialogClose>
          <DialogClose class={buttonClass()}>
            <span class={buttonLabelClass()}>Create</span>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function Confirm() {
  return (
    <Dialog defaultOpen presentation="dialog">
      <DialogTrigger class={buttonClass({ variant: 'danger' })}>
        <span class={buttonLabelClass()}>Delete</span>
      </DialogTrigger>
      {/* BoardUI's alert dialog starts on Cancel. */}
      <DialogContent size="sm" initialFocus="button">
        <DialogHeader
          title="Delete this worktree?"
          description="Its branch and any changes not pushed are gone for good."
          icon={ErrorWarningFillIcon}
          tone="danger"
          showCloseButton={false}
        />
        <DialogFooter>
          <DialogClose class={buttonClass({ variant: 'secondary' })}>
            <span class={buttonLabelClass()}>Cancel</span>
          </DialogClose>
          <DialogClose class={buttonClass({ variant: 'danger' })}>
            <span class={buttonLabelClass()}>Delete</span>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** A body taller than the screen and no footer: it scrolls to the panel's edge. */
export function Long() {
  return (
    <Dialog defaultOpen presentation="dialog">
      <DialogTrigger class={buttonClass()}>
        <span class={buttonLabelClass()}>About bots</span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader title="About bots" />
        <DialogBody class="flex flex-col gap-3">
          <For each={[...PARAGRAPHS, ...PARAGRAPHS]}>{(p) => <p>{p}</p>}</For>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

/** Ours only: UI SDK's bottom sheet, which `auto` picks on small touch screens. */
export function Sheet() {
  return (
    <Dialog defaultOpen presentation="sheet">
      <DialogTrigger class={buttonClass()}>
        <span class={buttonLabelClass()}>New bot</span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader title="New bot" description="A long-lived agent." />
        <DialogBody>
          It gets its own workspace and keeps working after you close this page.
        </DialogBody>
        <DialogFooter>
          <DialogClose class={buttonClass()}>
            <span class={buttonLabelClass()}>Create</span>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
