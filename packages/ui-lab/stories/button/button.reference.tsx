import {
  RiAddLine,
  RiDownloadLine,
  RiFileCopyLine,
  RiMoreLine,
  RiSettings3Line,
} from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { IconButton } from '@/components/base/buttons/icon-button';
import { Force } from '../../reference/Force';

const variants = ['primary', 'secondary', 'ghost', 'danger'] as const;

export function States() {
  return (
    <div className="grid grid-cols-4 items-center gap-3">
      {variants.map((variant) => (
        <>
          <Button variant={variant} leadingIcon={RiAddLine}>
            Rest
          </Button>
          <Force state="hover">
            <Button variant={variant} leadingIcon={RiAddLine}>
              Hover
            </Button>
          </Force>
          <Force state="hover active">
            <Button variant={variant} leadingIcon={RiAddLine}>
              Pressed
            </Button>
          </Force>
          <Button variant={variant} leadingIcon={RiAddLine} disabled>
            Disabled
          </Button>
        </>
      ))}
      <Force state="focus">
        <Button leadingIcon={RiAddLine}>Focus</Button>
      </Force>
    </div>
  );
}

export function Sizes() {
  return (
    <div className="flex flex-col items-center gap-3">
      {(['medium', 'small', 'xs'] as const).map((size) => (
        <div className="flex items-center gap-2">
          <Button size={size} leadingIcon={RiDownloadLine}>
            Export
          </Button>
          <Button size={size} variant="secondary">
            Cancel
          </Button>
          <Button size={size} variant="secondary" trailingIcon={RiMoreLine}>
            More
          </Button>
          <Button
            size={size}
            variant="secondary"
            iconOnly
            leadingIcon={RiSettings3Line}
            aria-label="Settings"
          />
        </div>
      ))}
    </div>
  );
}

export function IconButtons() {
  return (
    <div className="grid grid-cols-4 items-center gap-3">
      {(['medium', 'small'] as const).map((size) => (
        <>
          <IconButton size={size} icon={RiFileCopyLine} aria-label="Copy" />
          <Force state="hover">
            <IconButton size={size} icon={RiFileCopyLine} aria-label="Copy" />
          </Force>
          <Force state="hover active">
            <IconButton size={size} icon={RiFileCopyLine} aria-label="Copy" />
          </Force>
          <IconButton
            size={size}
            icon={RiFileCopyLine}
            aria-label="Copy"
            disabled
          />
        </>
      ))}
    </div>
  );
}
