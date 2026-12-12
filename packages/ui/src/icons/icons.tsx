import type { JSX } from '@solidjs/web';
import { For } from 'solid-js';
// Remix Icon, BoardUI's icon set. One SVG file per icon, read as text.
import addLine from 'remixicon/icons/System/add-line.svg?raw';
import alertFill from 'remixicon/icons/System/alert-fill.svg?raw';
import arrowDownSLine from 'remixicon/icons/Arrows/arrow-down-s-line.svg?raw';
import arrowRightLine from 'remixicon/icons/Arrows/arrow-right-line.svg?raw';
import checkLine from 'remixicon/icons/System/check-line.svg?raw';
import checkboxCircleFill from 'remixicon/icons/System/checkbox-circle-fill.svg?raw';
import closeLine from 'remixicon/icons/System/close-line.svg?raw';
import deleteBinLine from 'remixicon/icons/System/delete-bin-line.svg?raw';
import downloadLine from 'remixicon/icons/System/download-line.svg?raw';
import equalizerLine from 'remixicon/icons/Media/equalizer-line.svg?raw';
import errorWarningFill from 'remixicon/icons/System/error-warning-fill.svg?raw';
import errorWarningLine from 'remixicon/icons/System/error-warning-line.svg?raw';
import fileCopyLine from 'remixicon/icons/Document/file-copy-line.svg?raw';
import informationFill from 'remixicon/icons/System/information-fill.svg?raw';
import mailLine from 'remixicon/icons/Business/mail-line.svg?raw';
import moreLine from 'remixicon/icons/System/more-line.svg?raw';
import notification3Fill from 'remixicon/icons/Media/notification-3-fill.svg?raw';
import searchLine from 'remixicon/icons/System/search-line.svg?raw';
import settings3Line from 'remixicon/icons/System/settings-3-line.svg?raw';
import subtractLine from 'remixicon/icons/System/subtract-line.svg?raw';

export type Icon = (props: { class?: string }) => JSX.Element;

// Named for what they show, not where they come from: Remix's `RiAddLine`
// is `AddIcon` (outline is the default style) and `RiAlertFill` is
// `AlertFillIcon`. Each is filled in the text color, as `@remixicon/react`
// draws them, at 24px unless a class sizes it.
function icon(svg: string): Icon {
  const paths = [...svg.matchAll(/<path d="([^"]+)"(?! fill="none")/g)].map(
    (m) => m[1],
  );
  return (props) => (
    <svg
      class={['shrink-0 [:where(&)]:size-6', props.class]}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <For each={paths}>{(d) => <path d={d} />}</For>
    </svg>
  );
}

export const AddIcon = icon(addLine);
export const AlertFillIcon = icon(alertFill);
export const ArrowDownSIcon = icon(arrowDownSLine);
export const ArrowRightIcon = icon(arrowRightLine);
export const CheckIcon = icon(checkLine);
export const CheckboxCircleFillIcon = icon(checkboxCircleFill);
export const CloseIcon = icon(closeLine);
export const DeleteBinIcon = icon(deleteBinLine);
export const DownloadIcon = icon(downloadLine);
export const EqualizerIcon = icon(equalizerLine);
export const ErrorWarningFillIcon = icon(errorWarningFill);
export const ErrorWarningIcon = icon(errorWarningLine);
export const FileCopyIcon = icon(fileCopyLine);
export const InformationFillIcon = icon(informationFill);
export const MailIcon = icon(mailLine);
export const MoreIcon = icon(moreLine);
export const Notification3FillIcon = icon(notification3Fill);
export const SearchIcon = icon(searchLine);
export const Settings3Icon = icon(settings3Line);
export const SubtractIcon = icon(subtractLine);
