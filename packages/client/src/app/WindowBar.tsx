import { Button } from '@bica/ui/button/Button';
import { ChevronLeftIcon, ChevronIcon } from '@bica/ui/icons/icons';
import { canGoBack, canGoForward } from '../ui/layout';

/**
 * Back and Forward, for the Mac app, whose window has no browser buttons.
 * They sit after the sidebar toggle, in the row that holds the window
 * buttons, as in Claude's and Linear's Mac apps.
 */
export function HistoryButtons() {
  return (
    <>
      <Button
        square
        variant="ghost"
        size="small"
        title="Back"
        disabled={!canGoBack()}
        onClick={() => history.back()}
      >
        <ChevronLeftIcon class="size-4.5" />
      </Button>
      <Button
        square
        variant="ghost"
        size="small"
        title="Forward"
        disabled={!canGoForward()}
        onClick={() => history.forward()}
      >
        <ChevronIcon class="size-4.5" />
      </Button>
    </>
  );
}

/**
 * Props for the row that holds the Mac window buttons: dragging it, but not
 * its buttons, moves the window, and a double-click zooms it. Tauri's own
 * script reads the attribute; a browser ignores it.
 */
export const dragRegion = { 'data-tauri-drag-region': 'deep' } as const;
