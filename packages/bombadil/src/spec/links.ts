// The file links in the fake model's replies, one of each kind agents write,
// and what a click on each has to show. fixtures.ts makes the files.

/** Where the Bica under test keeps its projects, in the container. */
export const ROOT = '/tmp/bica';
export const DEMO = `${ROOT}/demo`;

export const FILES = {
  // Committed, so a random click on Discard can't take them away.
  [`${DEMO}/src/math.ts`]: Array.from(
    { length: 80 },
    (_, i) => `export const n${i} = ${i};\n`,
  ).join(''),
  [`${DEMO}/docs/plan.md`]: '# Plan\n\nThe boat leaves at nine.\n',
  [`${DEMO}/docs/meeting notes.md`]: 'We picked the green one.\n',
  // Outside every project.
  [`${ROOT}/reports/report.md`]: 'The bridge held.\n',
  [`${ROOT}/reports/build.log`]: 'Nothing burned down\n',
};

interface FileLink {
  kind: string;
  /** How the reply writes it, and the text that leaves on the page. */
  written: string;
  text: string;
  /** Words on the page, or the start of its path, once it is open. */
  shows: string;
}

function code(kind: string, path: string, shows: string): FileLink {
  return { kind, written: `\`${path}\``, text: path, shows };
}

export const LINKS: FileLink[] = [
  code('relative path', 'docs/plan.md', 'The boat leaves at nine.'),
  code('relative path with a line', 'src/math.ts:12', 'n79'),
  code('absolute path', `${DEMO}/src/math.ts`, 'n79'),
  code('file outside', `${ROOT}/reports/report.md`, 'The bridge held.'),
  code('log outside', `${ROOT}/reports/build.log`, 'Nothing burned down'),
  code('folder', 'docs/', '/p/'),
  code('folder outside', `${ROOT}/reports/`, 'A folder outside'),
  code('missing file', 'docs/gone.md', 'Not found'),
  code('name with a space', 'docs/meeting notes.md', 'We picked the green one'),
  {
    kind: 'path without backticks',
    written: `${DEMO}/docs/plan.md`,
    text: `${DEMO}/docs/plan.md`,
    shows: 'The boat leaves at nine.',
  },
  {
    kind: 'Markdown link, relative',
    written: '[the plan](docs/plan.md)',
    text: 'the plan',
    shows: 'The boat leaves at nine.',
  },
  {
    kind: 'Markdown link, absolute',
    written: `[the report](${ROOT}/reports/report.md)`,
    text: 'the report',
    shows: 'The bridge held.',
  },
];
