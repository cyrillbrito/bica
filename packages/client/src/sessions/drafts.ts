import { createSignal } from 'solid-js';

import type { PromptImage, QueuedPrompt } from '@bica/shared/protocol';
import { imageMarker, imageMarkers } from '@bica/shared/images';

// `ref` is the n of its `[Image #n]` marker. While it's still being read,
// `data` is empty and `preview` shows the file as picked.
export type Attached = PromptImage & {
  id: number;
  ref: number;
  preview?: string;
};

/** What's typed for a session or page, with its folded pastes and images. */
interface Draft {
  text: string;
  pastes: [number, string][];
  images: Attached[];
  // Why it couldn't be sent, or what else went wrong in its composer.
  problem: string;
}

// By session or page, so a draft doesn't follow you to the next one. Holds
// what changed since the page loaded; localStorage has the text from before.
// Images stay in memory, since they're too big, and the problem since a
// reload starts fresh.
const [drafts, setDrafts] = createSignal<Record<string, Draft>>(
  {},
  { name: 'drafts' },
);

function storageKey(key: string) {
  return `draft:${key}`;
}

function stored(key: string): Draft {
  const empty = { text: '', pastes: [], images: [], problem: '' };
  try {
    const saved = localStorage.getItem(storageKey(key));
    return { ...empty, ...(saved && JSON.parse(saved)) };
  } catch {
    return empty;
  }
}

export function draftOf(key: string) {
  return drafts()[key] ?? stored(key);
}

export function editDraft(
  key: string,
  change: (draft: Draft) => Partial<Draft>,
) {
  setDrafts((all) => {
    const was = all[key] ?? stored(key);
    const draft = { ...was, ...change(was) };
    const { text, pastes } = draft;
    try {
      if (text.trim())
        localStorage.setItem(storageKey(key), JSON.stringify({ text, pastes }));
      else localStorage.removeItem(storageKey(key));
    } catch {}
    return { ...all, [key]: draft };
  });
}

let lastId = 0;
export function imageId() {
  return ++lastId;
}

/** The highest image number in use, so a marker never means two images. */
export function highestRef(text: string, images: Attached[]) {
  return Math.max(
    0,
    ...images.map((i) => i.ref),
    ...[...text.matchAll(imageMarkers)].map((m) => Number(m[1])),
  );
}

/** Puts a prompt taken back from the queue into a draft, after what's there. */
export function restoreDraft(key: string, taken: QueuedPrompt) {
  editDraft(key, ({ text, images }) => {
    // Numbered past what the draft holds already, markers and all.
    const base = highestRef(text, images);
    const refs = new Set(taken.images.flatMap((i) => i.ref ?? []));
    const prompt = taken.prompt.replace(imageMarkers, (m, n) =>
      refs.has(Number(n)) ? imageMarker(Number(n) + base) : m,
    );
    let next = base + Math.max(0, ...refs);
    return {
      text: [text.trimEnd(), prompt].filter(Boolean).join('\n\n'),
      images: [
        ...images,
        ...taken.images.map((i) => ({
          ...i,
          id: imageId(),
          ref: i.ref === undefined ? ++next : i.ref + base,
        })),
      ],
    };
  });
}
