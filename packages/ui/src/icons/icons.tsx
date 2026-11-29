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
import layoutLeftLine from 'remixicon/icons/Design/layout-left-line.svg?raw';
import layoutRightLine from 'remixicon/icons/Design/layout-right-line.svg?raw';
import arrowLeftSLine from 'remixicon/icons/Arrows/arrow-left-s-line.svg?raw';
import arrowRightSLine from 'remixicon/icons/Arrows/arrow-right-s-line.svg?raw';
import gitBranchLine from 'remixicon/icons/Development/git-branch-line.svg?raw';
import folder3Line from 'remixicon/icons/Document/folder-3-line.svg?raw';
import terminalBoxLine from 'remixicon/icons/Development/terminal-box-line.svg?raw';
import chat3Line from 'remixicon/icons/Communication/chat-3-line.svg?raw';
import gitPullRequestLine from 'remixicon/icons/Development/git-pull-request-line.svg?raw';
import inboxLine from 'remixicon/icons/Business/inbox-line.svg?raw';
import pagesLine from 'remixicon/icons/Document/pages-line.svg?raw';
import timeLine from 'remixicon/icons/System/time-line.svg?raw';
import editBoxLine from 'remixicon/icons/Design/edit-box-line.svg?raw';
import fileList3Line from 'remixicon/icons/Document/file-list-3-line.svg?raw';
import gitCommitLine from 'remixicon/icons/Development/git-commit-line.svg?raw';
import menuLine from 'remixicon/icons/System/menu-line.svg?raw';
import commandLine from 'remixicon/icons/Development/command-line.svg?raw';
import home5Line from 'remixicon/icons/Buildings/home-5-line.svg?raw';
import kanbanView from 'remixicon/icons/Editor/kanban-view.svg?raw';
import listCheck from 'remixicon/icons/Editor/list-check.svg?raw';
import robot2Line from 'remixicon/icons/User & Faces/robot-2-line.svg?raw';
import sunLine from 'remixicon/icons/Weather/sun-line.svg?raw';
import moonLine from 'remixicon/icons/Weather/moon-line.svg?raw';
import loader4Line from 'remixicon/icons/System/loader-4-line.svg?raw';
import moneyDollarCircleLine from 'remixicon/icons/Finance/money-dollar-circle-line.svg?raw';
import notification3Line from 'remixicon/icons/Media/notification-3-line.svg?raw';
import filter3Line from 'remixicon/icons/System/filter-3-line.svg?raw';
import expandDiagonalLine from 'remixicon/icons/Arrows/expand-diagonal-line.svg?raw';
import codeSSlashLine from 'remixicon/icons/Development/code-s-slash-line.svg?raw';
import questionAnswerLine from 'remixicon/icons/Communication/question-answer-line.svg?raw';
import historyLine from 'remixicon/icons/System/history-line.svg?raw';
import chatNewLine from 'remixicon/icons/Communication/chat-new-line.svg?raw';
import folderOpenLine from 'remixicon/icons/Document/folder-open-line.svg?raw';
import arrowUpLine from 'remixicon/icons/Arrows/arrow-up-line.svg?raw';
import micLine from 'remixicon/icons/Media/mic-line.svg?raw';
import shareForwardLine from 'remixicon/icons/System/share-forward-line.svg?raw';
import expandUpDownLine from 'remixicon/icons/Arrows/expand-up-down-line.svg?raw';
import paletteLine from 'remixicon/icons/Design/palette-line.svg?raw';
import cpuLine from 'remixicon/icons/Device/cpu-line.svg?raw';
import serverLine from 'remixicon/icons/Device/server-line.svg?raw';
import key2Line from 'remixicon/icons/Others/key-2-line.svg?raw';
import plugLine from 'remixicon/icons/Others/plug-line.svg?raw';
import moonClearLine from 'remixicon/icons/Weather/moon-clear-line.svg?raw';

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
export const LayoutLeftIcon = icon(layoutLeftLine);
export const LayoutRightIcon = icon(layoutRightLine);
export const ArrowLeftSIcon = icon(arrowLeftSLine);
export const ArrowRightSIcon = icon(arrowRightSLine);
export const GitBranchIcon = icon(gitBranchLine);
export const Folder3Icon = icon(folder3Line);
export const TerminalBoxIcon = icon(terminalBoxLine);
export const Chat3Icon = icon(chat3Line);
export const GitPullRequestIcon = icon(gitPullRequestLine);
export const InboxIcon = icon(inboxLine);
export const PagesIcon = icon(pagesLine);
export const TimeIcon = icon(timeLine);
export const EditBoxIcon = icon(editBoxLine);
export const FileList3Icon = icon(fileList3Line);
export const GitCommitIcon = icon(gitCommitLine);
export const MenuIcon = icon(menuLine);
export const CommandIcon = icon(commandLine);
export const Home5Icon = icon(home5Line);
export const KanbanIcon = icon(kanbanView);
export const ListCheckIcon = icon(listCheck);
export const Robot2Icon = icon(robot2Line);
export const SunIcon = icon(sunLine);
export const MoonIcon = icon(moonLine);
export const Loader4Icon = icon(loader4Line);
export const MoneyDollarIcon = icon(moneyDollarCircleLine);
export const Notification3Icon = icon(notification3Line);
export const Filter3Icon = icon(filter3Line);
export const ExpandDiagonalIcon = icon(expandDiagonalLine);
export const CodeIcon = icon(codeSSlashLine);
export const QuestionAnswerIcon = icon(questionAnswerLine);
export const HistoryIcon = icon(historyLine);
export const ChatNewIcon = icon(chatNewLine);
export const FolderOpenIcon = icon(folderOpenLine);
export const ArrowUpIcon = icon(arrowUpLine);
export const MicIcon = icon(micLine);
export const ShareIcon = icon(shareForwardLine);
export const ExpandUpDownIcon = icon(expandUpDownLine);
export const PaletteIcon = icon(paletteLine);
export const CpuIcon = icon(cpuLine);
export const ServerIcon = icon(serverLine);
export const Key2Icon = icon(key2Line);
export const PlugIcon = icon(plugLine);
export const MoonClearIcon = icon(moonClearLine);
