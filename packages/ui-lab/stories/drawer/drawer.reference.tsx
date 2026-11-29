import { Button } from '@/components/base/buttons/button';
import {
  Drawer,
  DrawerBody,
  DrawerFooter,
  DrawerHeader,
  DrawerTrigger,
} from '@/components/base/drawer/drawer';

function Filters({ close }: { close: () => void }) {
  return (
    <>
      <DrawerHeader
        title="Filters"
        description="Show only the sessions that match."
      />
      <DrawerBody>
        Running sessions and the ones waiting on you show first, then the rest
        by when they last changed.
      </DrawerBody>
      <DrawerFooter>
        <Button variant="secondary" onClick={close}>
          Cancel
        </Button>
        <Button onClick={close}>Apply</Button>
      </DrawerFooter>
    </>
  );
}

export function Side() {
  return (
    <DrawerTrigger defaultOpen>
      <Button>Filters</Button>
      <Drawer>
        {({ close }: { close: () => void }) => <Filters close={close} />}
      </Drawer>
    </DrawerTrigger>
  );
}

export function Bottom() {
  return (
    <DrawerTrigger defaultOpen>
      <Button>Filters</Button>
      <Drawer placement="bottom">
        {({ close }: { close: () => void }) => <Filters close={close} />}
      </Drawer>
    </DrawerTrigger>
  );
}
