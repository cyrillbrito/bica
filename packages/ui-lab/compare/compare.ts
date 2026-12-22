// One story against BoardUI's twin, in one theme and size: both pages load
// in the same browser at the same viewport and density, then get measured,
// read as accessibility trees, and photographed. Runs in Node, inside
// Vitest's `compareStory` command (commands.ts), so it uses Node's APIs
// rather than Bun's.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pixelmatch from 'pixelmatch';
import type { Browser, Page } from 'playwright';
import { PNG } from 'pngjs';

import { diffAria, diffItems, diffPaint, type Difference } from './diff.ts';
import { collect, cropBox, type Measured } from './measure.ts';
import type { PartMap } from './parts.ts';
import type { Flags, Side, Size, Theme } from './types.ts';

export type EnvResult = {
  /** `dark-desktop` */
  env: string;
  differences: Difference[];
  /** Named part values that agree, for `bun run compare --all`. */
  matches: string[];
  pixels: number;
  ratio: number;
  /** BoardUI | ours | pixel diff, side by side. */
  sheet: string;
};

const VIEWPORTS: Record<Size, { width: number; height: number }> = {
  desktop: { width: 960, height: 600 },
  phone: { width: 390, height: 844 },
};
const TOLERANCE = 0.5;
export const SHEETS = resolve(import.meta.dirname, '../screenshots/parity');

async function act(
  page: Page,
  side: Side,
  config: PartMap | undefined,
  flags: Flags,
) {
  for (let i = 0; i < (flags.tab ?? 0); i++) await page.keyboard.press('Tab');
  for (const kind of ['hover', 'press'] as const) {
    const target = flags[kind];
    if (!target || !config) continue;
    const [part, index = '0'] = target.split(':');
    const sel =
      part === 'item'
        ? config.item[side]
        : `${config.item[side]} ${config.parts?.[part]?.[side]}`;
    const el = page.locator(sel).nth(Number(index));
    if (kind === 'hover') await el.hover();
    else {
      const box = (await el.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
    }
  }
  if (config?.act) await config.act(page, side);
}

async function shoot(
  page: Page,
  url: string,
  side: Side,
  config: PartMap | undefined,
  flags: Flags,
) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`${side} page error: ${e.message}`));
  await page.goto(url);
  await page.waitForFunction(
    () => document.querySelector('#app > div > :first-child'),
    null,
    { timeout: 15000 },
  );
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await act(page, side, config, flags);
  await page.waitForTimeout(300);
  // The same frame on both sides, every run: entrances jump to their end,
  // and loops, such as a spinner's turn, stop at their start.
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      if (a.effect?.getComputedTiming().iterations === Infinity) {
        a.pause();
        a.currentTime = 0;
      } else a.finish();
    }
  });
  const { act: _, ...plain } = config ?? ({} as PartMap);
  const measured = (await page.evaluate(collect, {
    config: config && plain,
    side,
  })) as Measured;
  return {
    measured,
    aria: await page.locator('body').ariaSnapshot(),
    box: await page.evaluate(cropBox),
    png: PNG.sync.read(await page.screenshot()),
    errors,
  };
}

function crop(png: PNG, x: number, y: number, w: number, h: number) {
  const out = new PNG({ width: w, height: h });
  PNG.bitblt(
    png,
    out,
    x,
    y,
    Math.min(w, png.width - x),
    Math.min(h, png.height - y),
    0,
    0,
  );
  return out;
}

export async function compareStory({
  browser,
  base,
  slug,
  theme,
  size,
  config,
  flags = {},
}: {
  browser: Browser;
  /** Where the lab is served, ending in `/`. */
  base: string;
  slug: string;
  theme: Theme;
  size: Size;
  config: PartMap | undefined;
  flags?: Flags;
}): Promise<EnvResult> {
  const viewport = VIEWPORTS[size];
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  });
  // Vitest's server sends every dynamic import through its test runner,
  // which these pages don't have, and Motion crashes on one without it.
  await context.addInitScript(() =>
    Object.assign(globalThis, {
      __vitest_browser_runner__: {
        wrapDynamicImport: (load: () => unknown) => load(),
      },
    }),
  );
  try {
    const [r, o] = await Promise.all([
      shoot(
        await context.newPage(),
        `${base}reference/?theme=${theme}#${slug}`,
        'ref',
        config,
        flags,
      ),
      shoot(
        await context.newPage(),
        `${base}frame.html?theme=${theme}#${slug}`,
        'ours',
        config,
        flags,
      ),
    ]);
    const env = `${theme}-${size}`;
    const items = diffItems(r.measured.items, o.measured.items, TOLERANCE);
    const differences = [
      ...[...r.errors, ...o.errors].map((text) => ({ id: 'error', text })),
      ...items.differences,
      ...diffPaint(r.measured.paint, o.measured.paint, TOLERANCE),
      ...diffAria(r.aria, o.aria),
    ].map((d) => ({ id: `${env} ${d.id}`, text: `${env} ${d.text}` }));

    const pad = 12;
    const box = {
      l: Math.max(0, Math.floor(Math.min(r.box.l, o.box.l) - pad)),
      t: Math.max(0, Math.floor(Math.min(r.box.t, o.box.t) - pad)),
      r: Math.min(viewport.width, Math.ceil(Math.max(r.box.r, o.box.r) + pad)),
      b: Math.min(viewport.height, Math.ceil(Math.max(r.box.b, o.box.b) + pad)),
    };
    const [x, y, w, h] = [
      box.l * 2,
      box.t * 2,
      (box.r - box.l) * 2,
      (box.b - box.t) * 2,
    ];
    const a = crop(r.png, x, y, w, h);
    const b = crop(o.png, x, y, w, h);
    const diff = new PNG({ width: w, height: h });
    const pixels = pixelmatch(a.data, b.data, diff.data, w, h, {
      threshold: 0.1,
      alpha: 0.3,
    });
    const sheet = new PNG({ width: w * 3 + 16, height: h });
    sheet.data.fill(128);
    PNG.bitblt(a, sheet, 0, 0, w, h, 0, 0);
    PNG.bitblt(b, sheet, 0, 0, w, h, w + 8, 0);
    PNG.bitblt(diff, sheet, 0, 0, w, h, w * 2 + 16, 0);
    const dir = resolve(SHEETS, slug);
    mkdirSync(dir, { recursive: true });
    const name = [
      env,
      flags.hover && 'hover',
      flags.press && 'press',
      flags.tab && 'focus',
    ]
      .filter(Boolean)
      .join('-');
    const path = resolve(dir, `${name}.png`);
    writeFileSync(path, PNG.sync.write(sheet));
    return {
      env,
      differences,
      matches: items.matches,
      pixels,
      ratio: pixels / (w * h),
      sheet: path,
    };
  } finally {
    await context.close();
  }
}
