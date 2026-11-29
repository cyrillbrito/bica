import { buttonClass, buttonLabelClass } from '@bica/ui/button/Button';
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTrigger,
} from '@bica/ui/drawer/Drawer';

function Filters() {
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
        <DrawerClose class={buttonClass({ variant: 'secondary' })}>
          <span class={buttonLabelClass()}>Cancel</span>
        </DrawerClose>
        <DrawerClose class={buttonClass()}>
          <span class={buttonLabelClass()}>Apply</span>
        </DrawerClose>
      </DrawerFooter>
    </>
  );
}

export function Side() {
  return (
    <Drawer defaultOpen>
      <DrawerTrigger class={buttonClass()}>
        <span class={buttonLabelClass()}>Filters</span>
      </DrawerTrigger>
      <DrawerContent>
        <Filters />
      </DrawerContent>
    </Drawer>
  );
}

export function Bottom() {
  return (
    <Drawer defaultOpen placement="bottom">
      <DrawerTrigger class={buttonClass()}>
        <span class={buttonLabelClass()}>Filters</span>
      </DrawerTrigger>
      <DrawerContent>
        <Filters />
      </DrawerContent>
    </Drawer>
  );
}
