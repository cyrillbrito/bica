import { Button } from '@/components/base/buttons/button';
import {
  AlertDialog,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTrigger,
} from '@/components/base/modal/modal';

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
    <ModalTrigger defaultOpen>
      <Button>New bot</Button>
      <Modal>
        {({ close }: { close: () => void }) => (
          <>
            <ModalHeader
              title="New bot"
              description="A long-lived agent with its own home and workspace."
            />
            <ModalBody>
              It gets its own workspace and keeps working after you close this
              page.
            </ModalBody>
            <ModalFooter>
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button onClick={close}>Create</Button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </ModalTrigger>
  );
}

export function Confirm() {
  return (
    <ModalTrigger defaultOpen>
      <Button variant="danger">Delete</Button>
      <AlertDialog
        title="Delete this worktree?"
        description="Its branch and any changes not pushed are gone for good."
        confirmLabel="Delete"
        cancelLabel="Cancel"
      />
    </ModalTrigger>
  );
}

export function Long() {
  return (
    <ModalTrigger defaultOpen>
      <Button>About bots</Button>
      <Modal>
        <ModalHeader title="About bots" />
        <ModalBody className="flex flex-col gap-3">
          {[...PARAGRAPHS, ...PARAGRAPHS].map((p) => (
            <p>{p}</p>
          ))}
        </ModalBody>
      </Modal>
    </ModalTrigger>
  );
}
