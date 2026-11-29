// Vitest commands run in Node, next to the browser, so a test in the page
// can drive two more pages of its own: BoardUI's story and ours.
import { globSync } from 'node:fs';
import { resolve } from 'node:path';
import type { BrowserCommand, TestProject } from 'vitest/node';

import { everywhere } from './accept.ts';
import { compareStory } from './compare.ts';
import { applyAccept } from './diff.ts';
import { partsKey, type Parts } from './parts.ts';
import type { Focus, StoryParity, Theme } from './types.ts';

const root = resolve(import.meta.dirname, '..');
let loaded: Promise<Parts> | undefined;
// Through Vite, so parts files import each other as the rest of the code does.
function loadParts(project: TestProject) {
  loaded ??= (async () => {
    const all: Parts = {};
    for (const file of globSync('stories/**/*.parts.ts', { cwd: root }))
      Object.assign(
        all,
        (await project.import<{ default: Parts }>(resolve(root, file))).default,
      );
    return all;
  })();
  return loaded;
}

function focus(): Focus | undefined {
  const env = process.env;
  if (!env.COMPARE_SLUG) return undefined;
  return {
    slug: env.COMPARE_SLUG,
    flags: {
      hover: env.COMPARE_HOVER || undefined,
      press: env.COMPARE_PRESS || undefined,
      tab: env.COMPARE_TAB ? Number(env.COMPARE_TAB) : undefined,
    },
    sizes: env.COMPARE_PHONE ? ['phone'] : undefined,
    themes:
      env.COMPARE_THEME && env.COMPARE_THEME !== 'both'
        ? [env.COMPARE_THEME as Theme]
        : undefined,
    all: !!env.COMPARE_ALL,
  };
}

export const parityFocus: BrowserCommand<[]> = () => focus();

export const compareStoryCommand: BrowserCommand<[slug: string]> = async (
  ctx,
  slug,
) => {
  const context = (
    ctx as unknown as { context: import('playwright').BrowserContext }
  ).context;
  const browser = context.browser();
  if (!browser) throw new Error('compareStory needs a Playwright browser');
  const url = ctx.project.browser?.vite.resolvedUrls?.local[0];
  if (!url) throw new Error('compareStory: the lab has no address');
  const base = new URL(url).origin + '/';
  const all = await loadParts(ctx.project);
  const key = partsKey(all, slug);
  const config = key ? all[key] : undefined;
  const f = focus()?.slug === slug ? focus() : undefined;
  const results = [];
  for (const size of f?.sizes ?? config?.sizes ?? ['desktop'])
    for (const theme of f?.themes ?? (['light', 'dark'] as const))
      results.push(
        await compareStory({
          browser,
          base,
          slug,
          theme,
          size,
          config,
          flags: f?.flags,
        }),
      );
  const differences = results.flatMap((r) => r.differences);
  const { open, stale } = f
    ? applyAccept(differences)
    : applyAccept(differences, config?.accept, everywhere);
  if (f) {
    for (const r of results) {
      console.log(
        `\n== ${slug} ${r.env}: ${r.pixels} px differ (${(r.ratio * 100).toFixed(2)}%) → ${r.sheet}`,
      );
      if (f.all)
        for (const line of r.matches) console.log(`   ${r.env} ${line}`);
      for (const d of r.differences.filter((d) => open.includes(d)))
        console.log(`!! ${d.text}`);
    }
    console.log(
      `\n${open.length ? `${open.length} values differ` : 'all values match'}`,
    );
  }
  return {
    key,
    open: open.map((d) => d.text),
    stale,
    accepted: differences.length - open.length,
    shots: results.map(({ env, pixels, ratio, sheet }) => ({
      env,
      pixels,
      ratio,
      sheet,
    })),
  } satisfies StoryParity;
};
