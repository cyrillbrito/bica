// Which code spans and links in a reply point to files.

// The `:line:column` a path may end in, each of them a range or a number.
const LINE = /(?::\d+(?:-\d+)?){0,2}$/;
const EXTENSIONS = new Set(
  'md mdx txt json jsonl ts tsx js jsx mjs cjs css html py go rs sh sql yaml yml toml lock env log csv xml svg png jpg jpeg gif pdf'.split(
    ' ',
  ),
);

/**
 * Code spans: `~/x`, `./x`, `/a/b`, `src/x.ts`, `src/`, or `REPORT.md`, with
 * an optional `:line:column`. Not `solid-js/web` or `args.path`.
 */
export function isPath(code: string): boolean {
  const name = code.replace(LINE, '');
  if (!/^[\w.~@+/-]+$/.test(name) || /^[-@]/.test(name)) return false;
  if (/^(?:~|\.\.?)\//.test(name) || /^\w[\w.-]*\/$/.test(name)) return true;
  const parts = name.split('/').filter(Boolean);
  if (name.startsWith('/')) return parts.length >= 2;
  if (parts.length > 1)
    return name.endsWith('/') || /\.\w+$/.test(parts.at(-1)!);
  return EXTENSIONS.has(name.split('.').at(-1)!) && name.includes('.');
}

/**
 * Whether a code span could name a file with more in its name than `isPath`
 * takes, such as `docs/meeting notes.md` or `app/[id].tsx`. A command, such
 * as `cat docs/plan.md`, looks the same, so it is a path only if that file
 * exists.
 */
export function mayBePath(code: string): boolean {
  // `cat docs/../plan.md` would be found as `plan.md`.
  if (/ .*\/\.\.\//.test(code)) return false;
  return isPath(code.replace(/[ ()[\]{}$&',#]|[^ -~]/g, '_'));
}

/**
 * The path a Markdown link or image points to; undefined for the web and for
 * a place on the page. GitHub's `#L12` becomes `:12`.
 */
export function linkedFile(href: string): string | undefined {
  const local = href.replace(/^file:\/\/(?:localhost)?(?=\/)/i, '');
  if (!local || /^(?:#|\?|\/\/|www\.)/.test(local)) return;
  // `plan.md:12` has the shape of a scheme too.
  const line = /^[\w-]+(?:\.[\w-]+)+:\d/.test(local);
  if (!line && /^[a-z][a-z\d+.-]*:/i.test(local)) return;
  const path = local
    .replace(/#L(\d+)(?:C\d+)?(?:-L?\d+(?:C\d+)?)?$/, ':$1')
    // A heading. A dot means the `#` is part of a file's name.
    .replace(/#[^/.]*$/, '');
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}
