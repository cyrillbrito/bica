import { Focusable } from 'react-aria-components';
import { Button } from '@/components/base/buttons/button';
import { Kbd } from '@/components/base/kbd/kbd';
import { Tooltip, TooltipTrigger } from '@/components/base/tooltip/tooltip';

export function Open() {
  return (
    <TooltipTrigger defaultOpen>
      <Focusable>
        <Button size="small">Share</Button>
      </Focusable>
      <Tooltip>Anyone with the link can view</Tooltip>
    </TooltipTrigger>
  );
}

export function Sizes() {
  return (
    <div className="flex flex-col items-center gap-16">
      {(['sm', 'md'] as const).map((size) => (
        <TooltipTrigger defaultOpen>
          <Focusable>
            <Button size="small">{size}</Button>
          </Focusable>
          <Tooltip size={size}>Anyone with the link can view</Tooltip>
        </TooltipTrigger>
      ))}
    </div>
  );
}

export function WithShortcut() {
  return (
    <TooltipTrigger defaultOpen>
      <Focusable>
        <Button size="small">Archive</Button>
      </Focusable>
      <Tooltip placement="bottom">
        Archive session
        <Kbd className="ms-2 bg-kbd-subtle-background">⌘E</Kbd>
      </Tooltip>
    </TooltipTrigger>
  );
}

export function Flipped() {
  return (
    <div className="fixed top-2 right-2">
      <TooltipTrigger defaultOpen>
        <Focusable>
          <Button size="small">Edge</Button>
        </Focusable>
        <Tooltip>Flips below and shifts in from the edge</Tooltip>
      </TooltipTrigger>
    </div>
  );
}

export function Sides() {
  return (
    <div className="grid grid-cols-2 gap-x-40 gap-y-16">
      {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
        <TooltipTrigger defaultOpen>
          <Focusable>
            <Button size="small">{side}</Button>
          </Focusable>
          <Tooltip placement={side}>On the {side}</Tooltip>
        </TooltipTrigger>
      ))}
    </div>
  );
}
