import { fileRoutes } from 'filesystem-routing/vite';
import { defineConfig, type Plugin } from 'vite';
import solid from '@solidjs/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import compression from 'compression';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

// Own ports so other projects never collide (live is 3141, see
// packages/server/cli/bica.ts); fail instead of hopping so the tailscale serve mapping
// stays right. The server runs one port up (packages/server/dev.ts).
const port = Number(process.env.BICA_PORT || 3142);

// The phone loads the dev server over a slow link (docs/running.md), and Vite
// dev sends everything uncompressed. Added before Vite's own middlewares.
function compress(): Plugin {
  return {
    name: 'bica:compress',
    configureServer(server) {
      const gzip = compression();
      // Its types expect Express requests; Vite passes plain Node ones.
      server.middlewares.use((req, res, next) =>
        gzip(req as never, res as never, next),
      );
    },
  };
}

// A build that reports to PostHog uploads source maps for its errors
// (docs/telemetry.md#source-maps), when hog, PostHog's CLI, can sign in: with
// a personal key in HOG_PERSONAL_API_KEY, or in GitHub Actions with the job's
// OIDC token, once posthog.json names the project. The build makes hidden
// maps, uploads them, and deletes them, since the server serves everything in
// dist/client.
const upload =
  !!process.env.BICA_POSTHOG_KEY &&
  (!!process.env.HOG_PERSONAL_API_KEY ||
    (!!process.env.ACTIONS_ID_TOKEN_REQUEST_URL && !!hogProject()));

function hogProject(): unknown {
  const file = join(import.meta.dirname, '../../posthog.json');
  return existsSync(file) && JSON.parse(readFileSync(file, 'utf8')).projectId;
}

function uploadSourceMaps(): Plugin {
  let outDir = '';
  return {
    name: 'bica:sourcemaps',
    apply: 'build',
    // The browser's build; the server one is never served.
    applyToEnvironment: (environment) => environment.name === 'client',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      if (!upload) return;
      try {
        // The release's name, the host, and the project come from
        // posthog.json, which HOG_HOST and HOG_PROJECT_ID override.
        execFileSync(
          'hog',
          [
            'error-tracking',
            'process',
            outDir,
            '--release-version',
            release(),
            '--delete-after',
          ],
          { stdio: 'inherit' },
        );
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT')
          throw new Error(
            "Uploading source maps needs hog, PostHog's CLI: https://posthog.com/docs/cli",
          );
        throw error;
      } finally {
        for (const file of readdirSync(outDir, { recursive: true }))
          if (String(file).endsWith('.map')) rmSync(join(outDir, String(file)));
      }
    },
  };
}

// The commit, as the server names its release (packages/server/src/server-info.ts).
function release() {
  const git = (...args: string[]) =>
    execFileSync('git', args, { encoding: 'utf8' }).trim();
  const dirty = git('status', '--porcelain', '--untracked-files=no') !== '';
  return `${git('rev-parse', 'HEAD')}${dirty ? '-dirty' : ''}`;
}

export default defineConfig({
  // No index.html or entry files: the plugin generates them around
  // src/App.tsx, wrapped in src/Document.tsx. `vite build` emits dist/client,
  // which the server serves in production (packages/server/cli/bica.ts).
  plugins: [
    solid({
      start: true,
      // Dev-only: capture control at /__solid/diagnostics (see docs/UI.md).
      diagnostics: true,
      // On by default in dev, they record every component and effect run and
      // made drawing a long session about 3x slower, which the phone feels.
      // Turn back on briefly to read a trace in Chrome's Performance panel.
      performanceTracks: false,
      // Also compile the `?pick=` route modules fileRoutes emits.
      extensions: ['.jsx', '.tsx'],
    }),
    fileRoutes({ types: true }),
    tailwindcss(),
    compress(),
    uploadSourceMaps(),
  ],
  server: {
    port,
    strictPort: true,
    // Reached from the phone through `tailscale serve` (docs/running.md).
    allowedHosts: ['.ts.net'],
    proxy: {
      '/ws': { target: `ws://127.0.0.1:${port + 1}`, ws: true },
      // The native apps' server picker (packages/server/src/server-info.ts).
      '/health': `http://127.0.0.1:${port + 1}`,
      // Files over HTTP (packages/server/src/files/download.ts).
      '/download/': `http://127.0.0.1:${port + 1}`,
      '/blob/': `http://127.0.0.1:${port + 1}`,
      '/attachment/': `http://127.0.0.1:${port + 1}`,
      // Artifacts and their kit (packages/server/src/artifacts).
      '/artifact-page/': `http://127.0.0.1:${port + 1}`,
      '/artifact-kit/': `http://127.0.0.1:${port + 1}`,
      // posthog-js, relayed to PostHog (docs/telemetry.md).
      '/relay/': `http://127.0.0.1:${port + 1}`,
    },
  },
  build: {
    target: 'esnext',
    assetsInlineLimit: 0,
    sourcemap: upload ? 'hidden' : false,
  },
});
