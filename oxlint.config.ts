import solidV2 from 'eslint-plugin-solid/configs/v2';

// bun lint reads this oxlint-format config (docs/dependencies.md).
export default {
  // Oxlint's defaults plus import, which no-cycle below needs on at the top.
  plugins: ['unicorn', 'typescript', 'oxc', 'import'],
  jsPlugins: ['eslint-plugin-solid', './lint/bica.js'],
  ignorePatterns: [
    '**/*.gen.*',
    '**/dist',
    '**/node_modules',
    // BoardUI's sources, fetched for the comparison (packages/ui-lab/AGENTS.md).
    'packages/ui-lab/reference/boardui',
  ],
  settings: solidV2.settings,
  rules: {
    ...solidV2.rules,
    // Pierre's `subscribe` calls back on every change, like an event handler.
    'solid/reactivity': ['warn', { customReactiveFunctions: ['subscribe'] }],
    'bica/type-tokens': 'error',
    'bica/radius-tokens': 'error',
    'bica/color-tokens': 'error',
    'bica/top-level-functions': 'error',
  },
  overrides: [
    {
      // Features import each other freely, so a cycle is the one mistake left
      // in the layout (docs/architecture.md).
      files: ['packages/client/**', 'packages/server/**', 'packages/shared/**'],
      rules: { 'import/no-cycle': ['error', { ignoreTypes: true }] },
    },
    { files: ['packages/server/**'], rules: { 'bica/git-commands': 'error' } },
    {
      // Sessions know no feature, so none can break them (docs/architecture.md).
      files: ['packages/server/src/sessions/**'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                // Everything outside, then the general parts back in. Saving a
                // form's secret takes one function, which only writes a file.
                group: [
                  '../**',
                  '!../harness',
                  '!../live',
                  '!../settings',
                  '!../storage',
                  '!../models',
                  '!../models/*',
                  '!../telemetry',
                  '!../telemetry/*',
                  '!../testing',
                  '!../testing/*',
                  '!../secrets',
                  '!../secrets/secrets',
                ],
                message:
                  'sessions/ imports no feature. Let the feature import sessions/ and join in from serve.ts or agents/extensions.ts, as onRunEnd, onArchive, and copiesFrom do.',
              },
            ],
          },
        ],
      },
    },
    {
      // PostHog's minified snippet, pasted as they ship it.
      files: ['packages/site/src/analytics/PostHog.astro'],
      rules: {
        'no-unused-expressions': 'off',
        'oxc/number-arg-out-of-range': 'off',
      },
    },
    {
      // The kit on trial keeps BoardUI's type scale (packages/ui/AGENTS.md).
      files: ['packages/ui/**', 'packages/ui-lab/**'],
      rules: { 'bica/type-tokens': 'off' },
    },
    {
      // BoardUI's reference app is React and copies BoardUI's own classes.
      files: [
        'packages/ui-lab/reference/**',
        'packages/ui-lab/stories/**/*.reference.tsx',
      ],
      rules: {
        ...Object.fromEntries(
          Object.keys(solidV2.rules).map((rule) => [rule, 'off']),
        ),
        'bica/type-tokens': 'off',
        'bica/radius-tokens': 'off',
        'bica/color-tokens': 'off',
      },
    },
  ],
  options: {
    typeAware: true,
    typeCheck: true,
  },
};
