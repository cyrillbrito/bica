import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { mount } from '../playground/mount';
import { stories } from '../playground/stories';

// Every story without a BoardUI twin, in each theme and screen size,
// against its committed screenshot in
// visual/<story>/<theme>-<size>-<platform>.png. A failure writes the new
// picture and a diff to .vitest/; `-u` accepts it. Stories with a twin are
// left out, since the parity suite measures them against BoardUI on every
// run, and a picture of each would only weigh down the repo.
const SIZES = { desktop: [960, 600], phone: [390, 844] } as const;

for (const story of stories.filter((entry) => !entry.twin)) {
  test(story.slug, async () => {
    mount(story.render);
    for (const [size, [width, height]] of Object.entries(SIZES)) {
      await page.viewport(width, height);
      for (const theme of ['light', 'dark'] as const) {
        document.documentElement.dataset.theme = theme;
        await expect
          .element(page.elementLocator(document.body))
          .toMatchScreenshot(`${story.slug}/${theme}-${size}`);
      }
    }
  });
}
