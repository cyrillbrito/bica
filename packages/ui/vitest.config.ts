import solid from '@solidjs/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

// The behavior tests next to each component, in headless Chromium, since
// popups, placement, and focus need a real browser. Stories, screenshots,
// and the comparison with BoardUI live in packages/ui-lab.
export default defineConfig({
  plugins: [solid(), tailwindcss()],
  test: {
    name: 'ui',
    include: ['src/**/*.test.tsx'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({ contextOptions: { deviceScaleFactor: 2 } }),
      instances: [{ browser: 'chromium' }],
    },
  },
});
