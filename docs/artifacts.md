# Artifacts

An artifact is an HTML page an agent builds as a report: a dashboard, an explainer, a comparison, anything a reply can't hold. Bica keeps it, lists it, and shows it full page in a theme you pick.

Each one is a single file in the data folder's `artifacts/`, titled by its `<title>`. Artifacts belong to no project or session, so any session can find one and change it.

## Looking at one

Artifacts, in the sidebar once you have one and always in ⌘K, lists them newest first. An open one reloads when its file changes and keeps its scroll. A path to one in a reply opens it too, and you can [pin](./layout.md#pins-and-the-preview) the ones you come back to.

There are three themes, each light and dark: Bica in warm greys and copper, Paper for calm reading, and Dashboard with vivid charts. Your pick is kept per device.

Export downloads one file that works anywhere, offline. It includes only the theme you picked and what the page uses.

## How an agent makes one

There is no artifact tool. The agent writes the page as a file and edits it like any other, so an update costs a small diff instead of the whole page. The `artifacts` skill teaches it how, and ships with Bica in `packages/server/src/artifacts/SKILL.md`. A skill of the same name in your home or workspace replaces it.

Every page includes the kit with one line in its `<head>`:

```html
<script src="/artifact-kit/kit.js"></script>
```

The kit is one script served by Bica, never from a CDN. It brings three things:

- Styles that make plain HTML with no classes read well.
- Tailwind, with only the theme's own colors, so a page can't leave its theme.
- [ECharts](https://echarts.apache.org), which takes its colors from the theme, so the agent never picks one. A theme change recolors every chart.

A theme is one CSS file in `packages/server/src/artifacts/kit/themes/`, plus its line in `themes.ts`.

## Safety

An artifact is code an agent wrote, so it runs in a sandbox, like the HTML files in [files.md](./files.md#safety). It can run scripts, but can't reach Bica.

## Sources

- [Claude Code artifacts](https://code.claude.com/docs/en/artifacts): HTML files the agent edits, a design skill, and pages that refresh.
- [html-chameleon](https://github.com/churin1116/html-chameleon): themes as CSS variables, baked into the file to share it.
- [Thariq Shihipar](https://claude.dev/blog/using-claude-code-the-unreasonable-effectiveness-of-html/): plain HTML first, and a skill once a pattern repeats.
- [Terse Tailwind for LLMs](https://casualdeveloper.net/post/2026-07-19-terse-tailwind/): Tailwind classes cost fewer tokens than handwritten CSS.
