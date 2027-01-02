import { useNavigate } from '@solidjs/router';
import { Show, createMemo, createSignal } from 'solid-js';

import type { GitStatus, Workspace, WorkspaceRef } from '@bica/shared/protocol';
import { downloadFile, type Open } from './files';
import { repos, useGitStatus, useLiveGitStatus } from '../git/git';
import CodeView from './CodeView';
import { Button } from '@bica/ui/button/Button';
import { previewKind } from './FilePreview';
import { DownloadIcon, PreviewIcon, WrapIcon } from '@bica/ui/icons/icons';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@bica/ui/segmented-control/SegmentedControl';
import { stored } from '../ui/stored';
import PinButton from '../pins/PinButton';

// Side by side by default; remembered for the tab's lifetime, and shared
// with commit diffs (git/CommitView).
const [split, setSplit] = createSignal(true);
export { split };
// Rendered by default; remembered for the tab's lifetime.
const [preview, setPreview] = createSignal(true);
// Off by default; remembered per device.
const [wrap, setWrap] = stored('wrap', false);
export { wrap };
function toggleWrap() {
  setWrap(!wrap());
}

/**
 * One file or diff, full size, with its File/Diff and Split/Unified
 * switches. `href` keeps those switches on the page it is shown in.
 */
export default function OpenFile(props: {
  workspace: { ref: WorkspaceRef; workspace: Workspace };
  open: Open;
  href: (open: Open) => string;
}) {
  const ref = () => props.workspace.ref;
  const status = useGitStatus(ref);
  const find = (s: GitStatus | null | undefined) => {
    const o = props.open;
    if (!s) return undefined;
    for (const r of repos(s)) {
      const list = o.view === 'staged' ? r.staged : r.unstaged;
      const found = list.find((x) => x.path === o.path);
      if (found) return { ...found, repo: r.path };
    }
    return undefined;
  };
  // The change behind an open diff: its version re-reads the view.
  const change = createMemo(() => find(status()), { name: 'openChange' });
  // A diff reads its sides from the server's status, so they never mix
  // with a saved copy's, which could show an old diff for a moment.
  const liveStatus = useLiveGitStatus(ref);
  const shownChange = createMemo(
    () => (props.open.view === 'file' ? change() : find(liveStatus())),
    { name: 'shownChange' },
  );

  const navigate = useNavigate();
  const o = () => props.open;
  const canPreview = () => o().view === 'file' && !!previewKind(o().path);
  const previewing = () => canPreview() && preview();
  return (
    <div class="flex min-h-0 flex-1 flex-col">
      <header class="flex h-10 shrink-0 items-center gap-2 border-b border-line px-3">
        {/* Short of room, the folder gives way before the name. */}
        <span class="flex min-w-0 flex-1 font-mono text-meta" title={o().path}>
          <span class="min-w-0 shrink-9999 truncate text-muted">
            <Show when={change()?.oldPath}>
              {(old) => <>{old()} →&nbsp;</>}
            </Show>
            {o().path.slice(0, o().path.lastIndexOf('/') + 1)}
          </span>
          <span class="min-w-0 truncate">
            {o().path.slice(o().path.lastIndexOf('/') + 1)}
          </span>
        </span>
        {/* Changes is the usual diff; only the staged one says so. */}
        <Show when={o().view === 'staged'}>
          <span class="shrink-0 text-meta text-muted">Staged</span>
        </Show>
        <SegmentedControl
          size="small"
          aria-label="Show"
          value={o().view === 'file' ? 'file' : 'diff'}
          onValueChange={(v) =>
            v &&
            navigate(
              props.href(
                v === 'file'
                  ? { ...o(), view: 'file' }
                  : {
                      ...o(),
                      view: o().view !== 'file' ? o().view : 'changes',
                    },
              ),
            )
          }
        >
          <SegmentedControlItem value="file">File</SegmentedControlItem>
          <SegmentedControlItem value="diff">Diff</SegmentedControlItem>
        </SegmentedControl>
        <Show when={o().view !== 'file'}>
          <SplitSwitch />
        </Show>
        <Show when={canPreview()}>
          <Button
            square
            variant="ghost"
            size="compact"
            class="aria-pressed:bg-active aria-pressed:text-fg"
            title={preview() ? 'Show the source' : 'Show it rendered'}
            aria-pressed={preview() ? 'true' : 'false'}
            onClick={() => setPreview(!preview())}
          >
            <PreviewIcon />
          </Button>
        </Show>
        <Show when={!previewing()}>
          <WrapButton />
        </Show>
        <Button
          square
          variant="ghost"
          size="compact"
          title="Download"
          onClick={() => void downloadFile(ref(), o().path)}
        >
          <DownloadIcon />
        </Button>
        <PinButton page={{ ...ref(), kind: 'file', ...o() }} />
      </header>
      <CodeView
        workspace={ref()}
        path={o().path}
        view={o().view}
        oldPath={shownChange()?.oldPath}
        repo={shownChange()?.repo}
        version={shownChange()?.version}
        blobs={shownChange()?.blobs}
        split={split()}
        wrap={wrap()}
        preview={preview()}
      />
    </div>
  );
}

/** Split or unified, for any diff shown full size; unified on a phone. */
export function SplitSwitch() {
  return (
    <SegmentedControl
      size="small"
      class="max-md:hidden"
      aria-label="Diff layout"
      value={split() ? 'split' : 'unified'}
      onValueChange={(v) => v && setSplit(v === 'split')}
    >
      <SegmentedControlItem value="split">Split</SegmentedControlItem>
      <SegmentedControlItem value="unified">Unified</SegmentedControlItem>
    </SegmentedControl>
  );
}

export function WrapButton() {
  return (
    <Button
      square
      variant="ghost"
      size="compact"
      class="aria-pressed:bg-active aria-pressed:text-fg"
      title={wrap() ? 'Scroll long lines' : 'Wrap long lines'}
      aria-pressed={wrap() ? 'true' : 'false'}
      onClick={toggleWrap}
    >
      <WrapIcon />
    </Button>
  );
}
