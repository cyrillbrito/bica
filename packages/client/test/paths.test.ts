import { expect, test } from 'bun:test';

import { isPath, linkedFile, mayBePath } from '../src/markdown/paths';

test('a Markdown link to a file is told from one to the web or the page', () => {
  const files = {
    'docs/plan.md': 'docs/plan.md',
    '../plan.md': '../plan.md',
    '/tmp/report.md': '/tmp/report.md',
    '~/notes/': '~/notes/',
    'docs/my plan.md': 'docs/my plan.md',
    'docs/my%20plan.md': 'docs/my plan.md',
    '100%.md': '100%.md',
    'file:///tmp/my%20report.md': '/tmp/my report.md',
    'plan.md:12': 'plan.md:12',
    'App.vue:12': 'App.vue:12',
    'src/a.ts:12:3': 'src/a.ts:12:3',
    'src/a.ts#L12': 'src/a.ts:12',
    'src/a.ts#L12C1-L20C4': 'src/a.ts:12',
    'docs/plan.md#next-steps': 'docs/plan.md',
    'C#/notes #1.md': 'C#/notes #1.md',
  };
  for (const [href, path] of Object.entries(files))
    expect(linkedFile(href)).toBe(path);
  for (const href of [
    'https://example.com/docs/plan.md',
    'HTTP://example.com',
    '//example.com/plan.md',
    'www.example.com',
    'mailto:ana@example.com',
    'tel:5551234',
    'localhost:3000',
    'vscode://file/tmp/plan.md',
    'javascript:alert(1)',
    '#next-steps',
    '',
  ])
    expect(linkedFile(href)).toBeUndefined();
});

test('a code span is a path on its own looks only when no command looks like it', () => {
  for (const code of ['docs/plan.md', 'src/a.ts:12-20', 'docs/', 'README.md'])
    expect(isPath(code)).toBe(true);
  // These wait for the disk to say whether the file exists.
  for (const code of [
    'docs/meeting notes.md',
    'Meeting notes.md:3',
    '/tmp/report (1).pdf',
    'app/[id].tsx',
    'docs/résumé.md',
    'cat docs/plan.md',
    './run.sh notes.md',
  ]) {
    expect(isPath(code)).toBe(false);
    expect(mayBePath(code)).toBe(true);
  }
  // And these are never asked about.
  for (const code of [
    'solid-js/web',
    'args.path',
    'bun run dev',
    'a = b.md',
    'cat a.md | wc',
    'cat docs/../plan.md',
    'echo "hi" > a.md',
  ])
    expect(mayBePath(code)).toBe(false);
});
