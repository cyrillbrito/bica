import {
  Errored,
  For,
  Loading,
  createEffect,
  createMemo,
  onSettled,
} from 'solid-js';

import type { FileDiffMetadata } from '@pierre/diffs';
import Failed from '@bica/ui/failed/Failed';
import { diffOptions } from '../files/pierre';

type Diffs = typeof import('@pierre/diffs');

/** A whole patch full size, each file's diff under its path. */
export default function PatchView(props: { patch: string }) {
  const files = createMemo(
    async () => {
      const patch = props.patch;
      const diffs = await import('@pierre/diffs');
      return {
        diffs,
        files: diffs.parsePatchFiles(patch).flatMap((p) => p.files),
      };
    },
    { name: 'patchFiles' },
  );
  return (
    <Errored fallback={(error) => <Failed error={error()} />}>
      <Loading>
        <For each={files().files}>
          {(f) => <FileBlock diffs={files().diffs} file={f} />}
        </For>
      </Loading>
    </Errored>
  );
}

function FileBlock(props: { diffs: Diffs; file: FileDiffMetadata }) {
  let host: HTMLDivElement | undefined;
  let instance: InstanceType<Diffs['FileDiff']> | undefined;
  onSettled(() => () => instance?.cleanUp());
  createEffect(
    () => ({ file: props.file, diffs: props.diffs }),
    ({ file, diffs }) => {
      if (!host) return;
      const options = {
        ...diffOptions(file.name, host.clientWidth, true),
        // Wrapped, not scrolled: a proposal is mostly prose.
        overflow: 'wrap' as const,
      };
      instance ??= new diffs.FileDiff(options);
      instance.setOptions(options);
      instance.render({
        fileDiff: file,
        containerWrapper: host,
        forceRender: true,
      });
    },
    { name: 'patchRender' },
  );
  return (
    <section class="border-b border-line last:border-b-0">
      <h3 class="sticky top-0 z-10 truncate border-b border-line bg-bg px-3 py-2 font-mono text-meta">
        {props.file.prevName && props.file.prevName !== props.file.name
          ? `${props.file.prevName} → ${props.file.name}`
          : props.file.name}
      </h3>
      <div ref={(el) => (host = el)} class="code-view" />
    </section>
  );
}
