import { playwright } from '@vitest/browser-playwright';
import { defineConfig, mergeConfig } from 'vitest/config';

import { compareStoryCommand, parityFocus } from './compare/commands.ts';
import vite from './vite.config.ts';

// Three suites over the stories, each its own project so each fails for its
// own reason (AGENTS.md):
// - stories: every story draws without errors and passes axe.
// - visual: every story matches its committed screenshot.
// - parity: every story with a BoardUI twin matches it.
export default mergeConfig(
  vite,
  defineConfig({
    test: {
      browser: {
        enabled: true,
        headless: true,
        // Retina, so screenshots show hairlines and carets as they look.
        provider: playwright({ contextOptions: { deviceScaleFactor: 2 } }),
        instances: [{ browser: 'chromium' }],
        commands: { compareStory: compareStoryCommand, parityFocus },
        expect: {
          toMatchScreenshot: {
            // visual/<story>/<theme>-<size>-darwin.png, beside the stories
            // rather than the test, so an agent finds a story's pictures.
            resolveScreenshotPath: ({ arg, ext, platform, root }) =>
              `${root}/visual/${arg}-${platform}${ext}`,
            resolveDiffPath: ({ arg, ext, platform, root }) =>
              `${root}/.vitest/visual/${arg}-${platform}${ext}`,
          },
        },
      },
      projects: [
        {
          extends: true,
          test: { name: 'stories', include: ['tests/stories.test.tsx'] },
        },
        {
          extends: true,
          test: { name: 'visual', include: ['tests/visual.test.tsx'] },
        },
        {
          extends: true,
          test: {
            name: 'parity',
            include: ['tests/parity.test.ts'],
            testTimeout: 120_000,
            // Its tests run at once, and a screenshot needs the page alone.
            browser: { screenshotFailures: false },
            maxConcurrency: 4,
          },
        },
      ],
    },
  }),
);
