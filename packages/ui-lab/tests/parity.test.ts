import { afterAll, expect as expectOutside, test } from 'vitest';
import { commands } from 'vitest/browser';

import { stories } from '../playground/stories';

// Every story with a BoardUI twin, against it, in both themes: computed
// styles of the parts in its parts.ts, everything else that paints, and the
// accessibility tree. What still differs, less what `accept` keeps on
// purpose, is written to stories/<folder>/<story>.parity.txt. A new
// difference fails the test; a fixed one fails it too, until `-u` shrinks
// the file. An empty list means the story matches.
const focus = await commands.parityFocus();
const paired = stories.filter(
  (entry) => entry.twin && (!focus || entry.slug === focus.slug),
);

// An `accept` entry covers every story of its parts.ts key, so it is stale
// only when none of them used it. Checked once every story has run.
const unused = new Map<string, Set<string>>();
let finished = 0;
afterAll(() => {
  if (focus || finished < paired.length) return;
  const stale = [...unused].flatMap(([key, patterns]) =>
    [...patterns].map((pattern) => `${key}: ${pattern}`),
  );
  expectOutside(
    stale,
    'accept entries in parts.ts that match nothing, so can go',
  ).toEqual([]);
});

for (const story of paired) {
  test.concurrent(story.slug, async ({ expect, annotate }) => {
    const result = await commands.compareStory(story.slug);
    // BoardUI | ours | pixel diff, shown under the test in Vitest's UI and report.
    for (const shot of result.shots)
      await annotate(
        `${shot.env}: ${(shot.ratio * 100).toFixed(1)}% of pixels differ`,
        {
          path: shot.sheet,
          contentType: 'image/png',
        },
      );
    // `bun run compare` prints its own report and checks nothing.
    if (focus) return;
    if (result.key) {
      const seen = unused.get(result.key);
      unused.set(
        result.key,
        seen
          ? new Set(result.stale.filter((p) => seen.has(p)))
          : new Set(result.stale),
      );
    }
    finished++;
    const header = [
      `# ${story.slug}: what differs from BoardUI, apart from what parts.ts accepts.`,
      `# ${result.accepted} accepted. Sheets: ${result.shots.map((s) => `${s.env} ${(s.ratio * 100).toFixed(1)}%`).join(', ')}, in screenshots/parity/${story.slug}/.`,
      '',
    ];
    await expect(
      [...header, ...result.open, ''].join('\n'),
    ).toMatchFileSnapshot(
      `../stories/${story.folder}/${story.slug}.parity.txt`,
    );
  });
}
