import solid from '@solidjs/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// The lab on its own port, see AGENTS.md. Our stories are Solid; BoardUI's
// reference page (reference/) and its twin stories (`*.reference.tsx`) are
// React, served on the same port to compare against. The tests reuse this
// config (vitest.config.ts).
const reference = /\/ui-lab\/(reference\/.*|stories\/.*\.reference)\.tsx$/;

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [
    solid({ exclude: reference }),
    react({ include: reference }),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      // BoardUI's sources import each other from `@/`.
      '@/': fileURLToPath(new URL('reference/boardui/', import.meta.url)),
    },
  },
  // Found up front, so Vite doesn't reload a test's page halfway to bundle
  // what BoardUI's page needs.
  optimizeDeps: {
    entries: ['index.html', 'frame.html', 'reference/index.html'],
    include: [
      '@remixicon/react',
      'motion/react',
      'react-aria-components',
      'react-dom/client',
      'tailwind-merge',
      'axe-core',
    ],
  },
  server: { port: 3145, strictPort: true, allowedHosts: ['.ts.net'] },
});
