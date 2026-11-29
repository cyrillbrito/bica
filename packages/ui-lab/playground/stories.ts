import type { JSX } from '@solidjs/web';

// A story is a named export of a `stories/<folder>/<Name>.stories.tsx`
// file, named after its component: a function that draws one state of it. The file names the
// component, the export names the state. Exports that aren't functions,
// such as shared sample data, are left out.
export type Story = () => JSX.Element;

export type StoryEntry = {
  component: string;
  name: string;
  /** `tooltip-with-shortcut`: the URL hash, and the name in every test. */
  slug: string;
  /** `tooltip`: the story's folder in `stories/`. */
  folder: string;
  /** BoardUI's `<name>.reference.tsx` beside it has the same export. */
  twin: boolean;
  /**
   * Findings the stories suite knows of, each with its reason: the file's
   * `known` export, under the story's export name. See tests/stories.test.tsx.
   */
  known: Record<string, string>;
  render: Story;
};

const modules = import.meta.glob<Record<string, unknown>>(
  '../stories/**/*.stories.tsx',
  { eager: true },
);

// BoardUI's twins are React, so read their export names from the source
// instead of loading React into a Solid page.
const references = import.meta.glob<string>('../stories/**/*.reference.tsx', {
  eager: true,
  query: '?raw',
  import: 'default',
});
const twins = new Set(
  Object.entries(references).flatMap(([path, source]) =>
    [...source.matchAll(/^export function (\w+)/gm)].map(
      ([, name]) => `${path.split('/').at(-2)}/${name}`,
    ),
  ),
);

function slugOf(component: string, name: string) {
  return `${component}-${name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

export const stories: StoryEntry[] = Object.entries(modules).flatMap(
  ([path, exports]) => {
    const component = path.replace(/^.*\/|\.stories\.tsx$/g, '');
    const folder = path.split('/').at(-2)!;
    const known = (exports.known ?? {}) as Record<
      string,
      Record<string, string>
    >;
    return Object.entries(exports).flatMap(([key, render]) => {
      if (typeof render !== 'function') return [];
      const name = key.replace(/(?<=[a-z])(?=[A-Z])/g, ' ');
      return [
        {
          component,
          name,
          slug: slugOf(component, name),
          folder,
          twin: twins.has(`${folder}/${key}`),
          known: known[key] ?? {},
          render: render as Story,
        },
      ];
    });
  },
);
