import axe from 'axe-core';
import { afterEach, beforeEach, expect, test } from 'vitest';

import { mount } from '../playground/mount';
import { boarduiPairs } from './contrast';
import { stories } from '../playground/stories';

// Every story, in both themes, draws without an error or a Solid warning,
// and passes axe's WCAG A and AA rules, contrast included. Each finding has
// a short id, such as `dark color-contrast .text-faint` or
// `warn STRICT_READ_UNTRACKED ../ui/src/button/Button.tsx:149`. A story
// file's `known` export lists findings kept for now, by story and id
// pattern, each with its reason; the rest fail, and so does a known one
// that no longer turns up.
type Finding = { id: string; detail: string };

let logged: Finding[] = [];
const original = { error: console.error, warn: console.warn };
function record(kind: 'error' | 'warn') {
  return (...args: unknown[]) => {
    const detail = args.map(String).join(' ');
    const code = detail.match(/\[([A-Z_]+)\]/)?.[1];
    const at = detail.match(/\n\s+at (\S+)/)?.[1];
    // Solid repeats each warning with its help links; keep one.
    if (code && logged.some((f) => f.detail.startsWith(detail.split('\n')[0])))
      return;
    logged.push({
      id: code
        ? `${kind} ${code}${at ? ` ${at}` : ''}`
        : `${kind} ${detail.split('\n')[0]}`,
      detail,
    });
  };
}
beforeEach(() => {
  logged = [];
  console.error = record('error');
  console.warn = record('warn');
});
afterEach(() => Object.assign(console, original));

function matches(pattern: string, id: string) {
  const re = new RegExp(
    `^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`,
  );
  return re.test(id) || re.test(id.replace(/^(light|dark) /, ''));
}

for (const story of stories) {
  test(story.slug, async () => {
    const found: Finding[] = [];
    const onError = (e: ErrorEvent) =>
      void found.push({
        id: `error ${e.message}`,
        detail: String(e.error?.stack ?? e.message),
      });
    window.addEventListener('error', onError);
    mount(story.render);
    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.theme = theme;
      // Entrances jump to their end and loops stop, so axe reads the colors
      // a person would see, however slow the run.
      await new Promise((done) => setTimeout(done, 300));
      for (const a of document.getAnimations()) {
        if (a.effect?.getComputedTiming().iterations === Infinity) a.pause();
        else a.finish();
      }
      const results = await axe.run(document.body, {
        runOnly: {
          type: 'tag',
          values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
        },
      });
      for (const v of results.violations)
        for (const node of v.nodes) {
          // BoardUI's own pairs are kept on purpose (tests/contrast.ts).
          const data = node.any[0]?.data as
            | { fgColor?: string; bgColor?: string }
            | undefined;
          if (
            v.id === 'color-contrast' &&
            `${data?.fgColor} on ${data?.bgColor}` in boarduiPairs
          )
            continue;
          found.push({
            id: `${theme} ${v.id} ${node.target.join(' ')}${data?.fgColor ? ` (${data.fgColor} on ${data.bgColor})` : ''}`,
            detail: node.failureSummary ?? v.help,
          });
        }
    }
    window.removeEventListener('error', onError);
    found.push(...logged);

    const known = Object.keys(story.known);
    const open = found.filter((f) => !known.some((k) => matches(k, f.id)));
    const stale = known.filter((k) => !found.some((f) => matches(k, f.id)));
    expect(
      open.map(
        (f) =>
          `${f.id}\n    ${f.detail.split('\n').slice(0, 3).join('\n    ')}`,
      ),
      'findings, see the top of tests/stories.test.tsx',
    ).toEqual([]);
    expect(
      stale,
      `known findings in ${story.folder}'s stories that no longer turn up, so can go`,
    ).toEqual([]);
  });
}
