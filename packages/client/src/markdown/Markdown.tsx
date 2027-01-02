import { getSharedHighlighter, type DiffsHighlighter } from '@pierre/diffs';
import { useNavigate } from '@solidjs/router';
import type {
  InlineNode,
  InlineParseResult,
  MarkdownExtension,
} from '@tanstack/markdown';
import { streamingMarkdownExtension } from '@tanstack/markdown/extensions/streaming';
import { renderHtml } from '@tanstack/markdown/html';
import { parseMarkdown } from '@tanstack/markdown/parser';
import {
  For,
  Loading,
  Show,
  createMemo,
  createSignal,
  onSettled,
  untrack,
} from 'solid-js';

import { CopyButton } from '@bica/ui/copy-button/CopyButton';

import { fileUrl, openPath, pathExists, showPath } from '../files/files';

import Mermaid from './Mermaid';
import { isPath, linkedFile, mayBePath } from './paths';
import Properties from './Properties';
import { createSmoothText } from './smooth-text';
import { CODE_THEME } from '../files/pierre';

// Pierre's shared Shiki instance, the same one the diff and file views use.
const LANGS = [
  'typescript',
  'tsx',
  'javascript',
  'jsx',
  'json',
  'bash',
  'python',
  'go',
  'rust',
  'css',
  'html',
  'sql',
  'yaml',
  'toml',
  'diff',
  'markdown',
];

const [shiki, setShiki] = createSignal<DiffsHighlighter | undefined>(
  undefined,
  {
    name: 'shiki',
  },
);
// Bumped when a language loads, so replies using it re-render.
const [langsLoaded, setLangsLoaded] = createSignal(0, { name: 'shikiLangs' });
const requested = new Set<string>();

void getSharedHighlighter({
  themes: [CODE_THEME.light, CODE_THEME.dark],
  langs: LANGS,
}).then((h) => setShiki(() => h));

function loadLang(lang: string) {
  if (requested.has(lang)) return;
  requested.add(lang);
  getSharedHighlighter({
    themes: [CODE_THEME.light, CODE_THEME.dark],
    langs: [lang],
  }).then(
    () => setLangsLoaded((n) => n + 1),
    () => {}, // Not a language Shiki knows: stays plain.
  );
}

function escape(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Every update re-renders every block, so finished code blocks come from here.
const cache = new Map<string, string>();

// Reads the signals, so the markdown memo re-runs once Shiki or a language is ready.
function highlight(code: string, lang?: string) {
  const h = shiki();
  if (!h || !lang || lang === 'plaintext' || lang === 'text')
    return escape(code);
  if (!h.hasLoadedLanguages([lang])) {
    langsLoaded();
    loadLang(lang);
    return escape(code);
  }
  const key = `${lang}\0${code}`;
  let html = cache.get(key);
  if (html === undefined) {
    // Only the spans: TanStack supplies <pre><code>.
    html = h
      .codeToHtml(code, {
        lang,
        themes: CODE_THEME,
        defaultColor: 'light-dark()',
      })
      .replace(/^<pre[^>]*><code[^>]*>/, '')
      .replace(/<\/code><\/pre>$/, '');
    if (cache.size > 500) cache.clear();
    cache.set(key, html);
  }
  return html;
}

// TanStack has no GFM autolinks: link bare `https://…` / `www.…` and `<https://…>`.
const ANGLE = /^<(https?:\/\/[^\s<>]+)>/;
const BARE = /^(?:https?:\/\/|www\.)[^\s<]+/;
function link(href: string, text: string, length: number): InlineParseResult {
  return {
    node: { type: 'link', href, children: [{ type: 'text', value: text }] },
    length,
  };
}
// Same trailing trim as GFM: punctuation, and a `)` with no opener.
function trimUrl(url: string): string {
  const trimmed = url.replace(/[?!.,:;*_~'"]+$/, '');
  const unbalanced =
    trimmed.endsWith(')') &&
    trimmed.split(')').length > trimmed.split('(').length;
  const next = unbalanced ? trimmed.slice(0, -1) : trimmed;
  return next === url ? url : trimUrl(next);
}
const autolinks: MarkdownExtension = {
  name: 'autolinks',
  inlineParser: {
    markers: '<hw',
    parse({ source, index, inLink }) {
      if (inLink) return;
      const rest = source.slice(index);
      const angle = ANGLE.exec(rest);
      if (angle?.[1]) return link(angle[1], angle[1], angle[0].length);
      if (/\w/.test(source[index - 1] ?? '')) return;
      const bare = BARE.exec(rest)?.[0];
      if (!bare) return;
      const url = trimUrl(bare);
      if (url === 'www.' || /^https?:\/\/$/.test(url)) return;
      const href = url.startsWith('www.') ? `https://${url}` : url;
      return link(href, url, url.length);
    },
  },
};

// Paths open in Bica, or with a modifier on the dev machine (files.ts).
const PATH = 'bica-path:';
// Bare text only links unmistakable paths: `~/…`, `./…`, and `/a/b/c`.
const BARE_PATH = /^(?:~|\.\.?)?\/[\w.@+-]+(?:\/[\w.@+-]+)*\/?(?::\d+){0,2}/;
const pathlinks: MarkdownExtension = {
  name: 'pathlinks',
  inlineParser: {
    markers: '~./',
    parse({ source, index, inLink }) {
      if (inLink || /[\w/.~]/.test(source[index - 1] ?? '')) return;
      const found = BARE_PATH.exec(source.slice(index))?.[0];
      if (!found) return;
      const path = found.replace(/[.,:;]+$/, '');
      if (path.startsWith('/') && path.split('/').filter(Boolean).length < 3)
        return;
      return link(PATH + path, path, path.length);
    },
  },
};
// Obsidian's `[[Note]]`, `[[Note|label]]`, and `![[embed]]`. They resolve
// by name across a vault, which Bica can't, so they read as links but don't open.
const WIKI = /^!?\[\[([^[\]|\n]+?)(?:\|([^[\]\n]+))?\]\]/;
const wikilinks: MarkdownExtension = {
  name: 'wikilinks',
  inlineParser: {
    markers: '[!',
    parse({ source, index, inLink }) {
      if (inLink) return;
      const found = WIKI.exec(source.slice(index));
      if (!found) return;
      const target = found[1]!.trim();
      return {
        node: {
          type: 'inlineComponent',
          name: 'wikilink',
          attributes: {},
          tagName: 'span',
          properties: { class: 'wikilink', title: target },
          children: [{ type: 'text', value: found[2]?.trim() || target }],
        },
        length: found[0].length,
      };
    },
  },
};

// An image on the dev machine, such as an agent's screenshot, has no URL
// until the server hands out a link to it. It starts as a link to the file,
// which stays when the file is gone, and `showImages` puts the picture in it.
function localImage(src: string, alt: string): InlineNode {
  return {
    type: 'inlineComponent',
    name: 'local-image',
    attributes: {},
    tagName: 'a',
    properties: { href: PATH + src, 'data-image': src },
    children: [{ type: 'text', value: alt || src }],
  };
}
// Kept, since a growing block draws again on every streamed line. A link
// lasts an hour, so each is asked for again before that.
const imageUrls = new Map<string, Promise<string | undefined>>();
const IMAGE_URL_MS = 50 * 60_000;
function imageUrl(path: string, cwd?: string) {
  const key = `${cwd ?? ''}\0${path}`;
  let url = imageUrls.get(key);
  if (!url) {
    url = fileUrl(path, cwd).catch(() => undefined);
    imageUrls.set(key, url);
    setTimeout(() => imageUrls.delete(key), IMAGE_URL_MS);
  }
  return url;
}
// Kept a moment, since a growing block draws again on every streamed line.
const found = new Map<string, Promise<boolean>>();
const FOUND_MS = 10_000;
function linkFoundPaths(block: HTMLElement, cwd?: string) {
  for (const code of block.querySelectorAll('code')) {
    const path = code.textContent;
    if (code.closest('a, pre') || !mayBePath(path)) continue;
    const key = `${cwd ?? ''}\0${path}`;
    let exists = found.get(key);
    if (!exists) {
      found.set(key, (exists = pathExists(path, cwd)));
      setTimeout(() => found.delete(key), FOUND_MS);
    }
    void exists.then((yes) => {
      if (!yes) return;
      const link = document.createElement('a');
      link.setAttribute('href', PATH + path);
      code.replaceWith(link);
      link.append(code);
    });
  }
}
function showImages(block: HTMLElement, cwd?: string) {
  for (const link of block.querySelectorAll<HTMLElement>('a[data-image]'))
    void imageUrl(link.dataset.image!, cwd).then((url) => {
      if (!url) return;
      const img = new Image();
      img.alt = link.textContent ?? '';
      img.onload = () => link.replaceChildren(img);
      img.src = url;
    });
}

type Node = {
  type?: string;
  value?: string;
  src?: string;
  alt?: string;
  children?: Node[];
  // A list's items, and a table's cells.
  items?: Node[];
  header?: Node[];
  rows?: Node[][];
};
function linkPaths(node: Node): void {
  const { items = [], header = [], rows = [] } = node;
  for (const part of [...items, ...header, ...rows.flat()]) linkPaths(part);
  if (node.type === 'link' || !node.children) return;
  node.children = node.children.map((child) => {
    if (child.type === 'image' && child.src?.startsWith(PATH))
      return localImage(child.src.slice(PATH.length), child.alt ?? '');
    if (child.type === 'inlineCode' && isPath(child.value!)) {
      const linked: InlineNode = {
        type: 'link',
        href: PATH + child.value!,
        children: [child as InlineNode],
      };
      return linked;
    }
    linkPaths(child);
    return child;
  });
}

// The page's title is its one h1, so a `#` in Markdown is an h2 under it.
function shiftHeadings(html: string) {
  return html.replace(
    /<(\/?)h([1-6])\b/g,
    (_, close: string, n: string) => `<${close}h${Math.min(6, +n + 1)}`,
  );
}

// Model output is untrusted: TanStack escapes raw HTML and drops unsafe URLs.
// Heading ids would change as a streamed heading grows.
const options = {
  extensions: [streamingMarkdownExtension(), autolinks, pathlinks, wikilinks],
  frontmatter: false,
  headingIds: false,
  // The library's own cleaning drops `plan.md:12` and the spaces in a name.
  urlTransform: (href: string, _kind: unknown, cleaned: string) => {
    const file = linkedFile(href);
    return file ? PATH + file : cleaned;
  },
};
// Files only: in a reply, a leading `---` is a rule more often than metadata.
const fileOptions = { ...options, frontmatter: true };

/**
 * Re-parses the whole text on every update (it's fast), then renders each
 * top-level block separately: a block whose HTML didn't change keeps its
 * DOM, so while streaming only the last block is replaced.
 */
export default function Markdown(props: {
  text: string;
  // Where relative paths start.
  cwd?: string;
  // A reply that may still grow: added text types in. Read once.
  streaming?: boolean;
  // A whole file: leading YAML frontmatter shows as properties.
  frontmatter?: boolean;
}) {
  const navigate = useNavigate();
  const streaming = untrack(() => props.streaming);
  const smooth = streaming ? createSmoothText(() => props.text) : undefined;
  const text = () => (smooth ? smooth.text() : props.text);
  const parsed = createMemo(
    () => parseMarkdown(text(), props.frontmatter ? fileOptions : options),
    { name: 'markdownDocument' },
  );
  const blocks = createMemo(
    () => {
      const source = text();
      const nodes = parsed().children;
      return nodes.map((node, i) => {
        // A diagram renders once its fence closes, not on every streamed line.
        const closed =
          i < nodes.length - 1 || /\n(```|~~~)\s*$/.test(source.trimEnd());
        if (node.type === 'code' && node.lang === 'mermaid' && closed)
          return { key: `${i}:mermaid:${node.value}`, mermaid: node.value };
        linkPaths(node);
        const html = shiftHeadings(
          renderHtml(
            { type: 'root', children: [node] },
            { highlighter: highlight },
          ),
        );
        return { key: `${i}:${html}`, html };
      });
    },
    { name: 'markdownBlocks' },
  );
  // A block that starts after the first paint fades in, unless it came with
  // a catch-up; the last block re-rendering as it grows isn't new.
  let ready = false;
  let newest = -1;
  onSettled(() => {
    ready = true;
  });
  // The code block under the pointer gets a copy button in its corner.
  const [code, setCode] = createSignal<HTMLPreElement | undefined>(undefined, {
    name: 'hoveredCode',
  });
  return (
    <div
      class="markdown relative"
      onPointerOver={(event) => {
        const pre = (event.target as Element).closest('pre');
        if (pre && pre !== code()) setCode(pre);
      }}
      onPointerLeave={() => setCode(undefined)}
      onClick={(event) => {
        // Links leave the app in a new tab. Paths open in Bica, with ⌘ in
        // the editor, and with Alt in Finder.
        const link = (event.target as Element).closest('a');
        if (!link?.href) return;
        event.preventDefault();
        const href = link.getAttribute('href') ?? '';
        const path = href.startsWith(PATH) && href.slice(PATH.length);
        if (path && (event.metaKey || event.ctrlKey || event.altKey))
          void openPath(path, props.cwd, event.altKey);
        else if (path) void showPath(path, props.cwd, navigate);
        else window.open(link.href, '_blank', 'noopener');
      }}
    >
      <Show when={parsed().frontmatter?.trim()}>
        {(yaml) => <Properties yaml={yaml()} />}
      </Show>
      <For each={blocks()} keyed={(b) => b.key}>
        {(block, i) => {
          const n = untrack(i);
          const fresh = smooth && ready && n > newest && !smooth.jumped();
          newest = Math.max(newest, n);
          const diagram = untrack(block).mermaid;
          if (diagram !== undefined)
            return (
              <Loading>
                <Mermaid text={diagram} class="my-3" />
              </Loading>
            );
          return (
            <div
              ref={(el) => {
                // Once the block's HTML is in.
                queueMicrotask(() => {
                  const cwd = untrack(() => props.cwd);
                  showImages(el, cwd);
                  linkFoundPaths(el, cwd);
                });
              }}
              class={fresh ? 'stream-in' : 'contents'}
              // Safe: renderHtml escapes raw HTML, and Shiki escapes code.
              // eslint-disable-next-line solid/no-innerhtml
              innerHTML={block().html}
            />
          );
        }}
      </For>
      <Show when={code()?.isConnected && code()}>
        {(pre) => (
          <div
            class="absolute"
            style={{
              top: `${pre().offsetTop + 10}px`,
              left: `${pre().offsetLeft + pre().offsetWidth - 38}px`,
            }}
          >
            <CopyButton
              title="Copy code"
              text={() => pre().textContent ?? ''}
              class="bg-surface text-muted"
            />
          </div>
        )}
      </Show>
    </div>
  );
}
