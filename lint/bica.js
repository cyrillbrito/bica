import { readFileSync } from 'node:fs';

import { definePlugin, defineRule } from '@oxlint/plugins';

// The type scale lives in packages/client/src/App.css (@theme). Tailwind's own sizes and
// families are removed there, so they would silently do nothing; raw sizes
// would bypass the scale. Both fail here. See docs/UI.md, Tokens.
const REMOVED =
  /(?:^|[\s:'"`])(text-(?:xs|sm|base|lg|[2-9]?xl|(?:body|caption|title|headline|display)-[\w-]+)|font-(?:sans|serif))(?=$|[\s'"`])/;
const RAW = /(?:^|[\s:'"`])((?:text|font)-\[[^\]]*\])/;

function check(context, node, value) {
  if (typeof value !== 'string') return;
  const removed = REMOVED.exec(value);
  if (removed) {
    context.report({
      node,
      messageId: 'removed',
      data: { cls: removed[1] },
    });
  }
  const raw = RAW.exec(value);
  // Colors like text-[var(--x)] are fine; em keeps markdown headings relative.
  if (raw && /\d(px|rem)?\]$|font-\[/.test(raw[1])) {
    context.report({ node, messageId: 'raw', data: { cls: raw[1] } });
  }
}

const typeTokens = defineRule({
  meta: {
    messages: {
      removed:
        '`{{cls}}` is not part of the type scale. Use text-meta, text-ui, text-code, text-read, text-title, text-display or font-ui, font-mono.',
      raw: '`{{cls}}` bypasses the type scale. Use a role token from App.css @theme.',
    },
  },
  create(context) {
    return {
      Literal: (node) => check(context, node, node.value),
      TemplateElement: (node) => check(context, node, node.value.cooked),
    };
  },
});

// Radii are trimmed the same way (packages/client/src/App.css @theme): Tailwind's other sizes
// do nothing, and raw ones break the set.
const RADIUS =
  /(?:^|[\s:'"`])(rounded(?:-(?:[trblse]|tl|tr|bl|br|ss|se|es|ee))?(?:-([\w[\].%-]+))?)(?=$|[\s'"`])/g;
const RADII = new Set([
  'sm',
  'md',
  'lg',
  'card',
  'sheet',
  'tray',
  'cell',
  'full',
  'none',
]);

function checkRadius(context, node, value) {
  if (typeof value !== 'string') return;
  for (const m of value.matchAll(RADIUS)) {
    if (!RADII.has(m[2])) {
      context.report({ node, messageId: 'radius', data: { cls: m[1] } });
    }
  }
}

const radiusTokens = defineRule({
  meta: {
    messages: {
      radius:
        '`{{cls}}` is not part of the radius set. Use rounded-sm, -md, -lg (controls), -card, -sheet, -tray (surfaces), -cell (meter cells), -full or -none.',
    },
  },
  create(context) {
    return {
      Literal: (node) => checkRadius(context, node, node.value),
      TemplateElement: (node) => checkRadius(context, node, node.value.cooked),
    };
  },
});

// Colors are trimmed too (packages/client/src/App.css @theme): Tailwind's palette does
// nothing there, and a raw value skips the tokens and their dark mode.
const COLOR_UTILITY =
  '(?:bg|text|border(?:-[trblxyse])?|fill|stroke|ring|ring-offset|outline|decoration|divide|caret|accent|shadow|from|via|to|placeholder)';
const COLOR = new RegExp(
  `(?:^|[\\s:'"\`])(${COLOR_UTILITY}-(?:(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\\d{2,3}|white|black|\\[(?:#|rgba?\\(|hsla?\\(|oklch\\(|color:)[^\\]]*\\])(?:\\/\\d+)?)(?=$|[\\s'"\`])`,
  'g',
);

// In the app, a color name must also be one the themes define: the kit's
// (packages/ui/src/theme.css), which resets the palette, and App.css, which
// layers Bica's tokens on it. Any other name draws nothing. The names are
// read from both, so a new token needs no change here.
const THEME = ['../packages/ui/src/theme.css', '../packages/client/src/App.css']
  .map((file) => readFileSync(new URL(file, import.meta.url), 'utf8'))
  .join('\n');
function themeNames(prefix) {
  const names = new Set();
  for (const m of THEME.matchAll(
    new RegExp(`--${prefix}-([a-z][\\w-]*):`, 'g'),
  ))
    if (!m[1].includes('--')) names.add(m[1]);
  return names;
}
const THEME_COLORS = themeNames('color');
const THEME_TEXT = themeNames('text');
const THEME_SHADOWS = themeNames('shadow');
const THEME_UTILITIES = new Set(
  [...THEME.matchAll(/@utility ([\w-]+)/g)].map((m) => m[1]),
);
// What these utilities take besides a color: styles, sides, alignments.
const NOT_COLORS = new Set(
  'transparent current inherit none left right center justify start end wrap nowrap balance pretty ellipsis clip solid dashed dotted double hidden wavy auto inset fixed local scroll cover contain repeat no-repeat repeat-x repeat-y repeat-round repeat-space top bottom t r b l s e x y x-reverse y-reverse from-font clone slice rule width linecap linejoin opacity dasharray dashoffset miterlimit'.split(
    ' ',
  ),
);
const NOT_COLOR_PREFIX =
  /^(?:linear|radial|conic|clip|origin|blend|offset)-|^[trblxyse]-\d/;
const THEME_CLASS = new RegExp(
  `(?:^|[\\s:'"\`!])(${COLOR_UTILITY.replace('ring|ring-offset', 'ring-offset|ring')}-([a-z][a-z0-9-]*))(?=$|[\\s/'"\`])`,
  'g',
);

function knownInTheme(utility, value) {
  if (THEME_COLORS.has(value) || NOT_COLORS.has(value)) return true;
  if (NOT_COLOR_PREFIX.test(value)) return true;
  if (THEME_UTILITIES.has(`${utility}-${value}`)) return true;
  if (utility === 'text') return THEME_TEXT.has(value);
  if (utility === 'shadow') return THEME_SHADOWS.has(value);
  return false;
}

function checkColor(context, node, value) {
  if (typeof value !== 'string') return;
  for (const m of value.matchAll(COLOR)) {
    context.report({ node, messageId: 'color', data: { cls: m[1] } });
  }
  if (!context.filename.includes('packages/client/')) return;
  for (const m of value.matchAll(THEME_CLASS)) {
    const utility = m[1].slice(0, -m[2].length - 1);
    if (new RegExp(COLOR.source).test(m[0])) continue;
    if (!knownInTheme(utility, m[2]))
      context.report({ node, messageId: 'unknown', data: { cls: m[1] } });
  }
}

const colorTokens = defineRule({
  meta: {
    messages: {
      color:
        '`{{cls}}` is not a color token. Use one from App.css @theme (bg, panel, surface, well, fg, muted, accent, the status colors…), or add one there.',
      unknown:
        '`{{cls}}` names no token in App.css @theme, so it draws nothing. Use a defined color (or shadow, or text size), or add it there.',
    },
  },
  create(context) {
    return {
      Literal: (node) => checkColor(context, node, node.value),
      TemplateElement: (node) => checkColor(context, node, node.value.cooked),
    };
  },
});

// The server runs git only from packages/server/src/git/commands.ts, so every git
// command reads in one place, typed. Tests set up their repos with raw git.
const gitCommands = defineRule({
  meta: {
    messages: {
      raw: 'Run git through a function in server/src/git/commands.ts, not here.',
    },
  },
  create(context) {
    const file = context.filename;
    if (/git\/commands\.ts$|\.test\.ts$|\/testing\//.test(file)) return {};
    return {
      // Bun.spawn(['git', ...]) and the like.
      ArrayExpression(node) {
        const first = node.elements[0];
        if (first?.type === 'Literal' && first.value === 'git')
          context.report({ node, messageId: 'raw' });
      },
      // Bun Shell: $`git ...`.
      TaggedTemplateExpression(node) {
        if (/^\s*git(\s|$)/.test(node.quasi.quasis[0].value.cooked))
          context.report({ node, messageId: 'raw' });
      },
    };
  },
});

// A named function at the top of a file reads as one: `function x()`, not
// `const x = () =>`. A type on the constant is the real need for an arrow, as
// it types the parameters; nested arrows are fine.
const topLevelFunctions = defineRule({
  meta: {
    fixable: 'code',
    messages: {
      declaration:
        'Write top-level `{{name}}` as `function {{name}}()`, not as a constant.',
    },
  },
  create(context) {
    const source = context.sourceCode;
    function toDeclaration(name, arrow) {
      const between = source.text.slice(arrow.range[0], arrow.body.range[0]);
      let head = between.replace(/\s*=>\s*\(?\s*$/, '');
      if (arrow.async) head = head.replace(/^async\s*/, '');
      if (!/^[(<]/.test(head)) head = `(${head})`;
      const body =
        arrow.body.type === 'BlockStatement'
          ? source.getText(arrow.body)
          : `{\nreturn ${source.getText(arrow.body)};\n}`;
      const async = arrow.async ? 'async ' : '';
      return `${async}function ${name}${head} ${body}`;
    }
    return {
      VariableDeclaration(node) {
        const parent = node.parent;
        const top =
          parent.type === 'Program' ||
          (parent.type === 'ExportNamedDeclaration' &&
            parent.parent.type === 'Program');
        if (!top || node.kind !== 'const') return;
        for (const declarator of node.declarations) {
          const init = declarator.init;
          if (
            !init ||
            declarator.id.type !== 'Identifier' ||
            declarator.id.typeAnnotation ||
            (init.type !== 'ArrowFunctionExpression' &&
              init.type !== 'FunctionExpression')
          )
            continue;
          const name = declarator.id.name;
          const fixable =
            init.type === 'ArrowFunctionExpression' &&
            node.declarations.length === 1;
          context.report({
            node: declarator,
            messageId: 'declaration',
            data: { name },
            fix: fixable
              ? (fixer) => fixer.replaceText(node, toDeclaration(name, init))
              : undefined,
          });
        }
      },
    };
  },
});

export default definePlugin({
  meta: { name: 'bica' },
  rules: {
    'type-tokens': typeTokens,
    'radius-tokens': radiusTokens,
    'color-tokens': colorTokens,
    'top-level-functions': topLevelFunctions,
    'git-commands': gitCommands,
  },
});
