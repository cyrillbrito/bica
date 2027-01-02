// One bug per rule, put into Bica's source inside the container to prove that
// the rule can fail. A rule without a bug doesn't pass the type check
// (paired.ts).

export interface Bug {
  /** What the user would see. */
  does: string;
  /** The file to break, from the repo's root. */
  file: string;
  /** Must be in the file exactly once. */
  find: string;
  replace: string;
}

export const bugs = {
  sentPromptShows: {
    does: 'A prompt with a 3 in it shows as an empty box',
    file: 'packages/client/src/sessions/MessageRow.tsx',
    find: '                  {user().text}\n',
    replace:
      "                  {user().text.includes('3') ? '' : user().text}\n",
  },
  sentPromptShowsOnce: {
    does: 'A prompt with a 3 in it shows twice',
    file: 'packages/client/src/sessions/MessageRow.tsx',
    find: '                  {user().text}\n',
    replace:
      "                  {user().text.includes('3') ? `${user().text} ${user().text}` : user().text}\n",
  },
  workEnds: {
    does: 'The line that says the agent is working never goes away',
    file: 'packages/client/src/routes/s/[id].tsx',
    find: '<Show when={waiting()}>\n                      {(w) => <Working since={w().since} retry={w().retry} />}',
    replace: '<Show when={true}>\n                      <Working />',
  },
  neverScrollsSideways: {
    does: 'The page is never narrower than 1000 pixels',
    file: 'packages/client/src/Document.tsx',
    find: '<body>{',
    replace: '<body style="min-width: 1000px">{',
  },
  neverStaysBlank: {
    does: 'Opening a workspace page empties the whole page',
    file: 'packages/client/src/routes/p/[id].tsx',
    find: '  const current = useCurrentWorkspace();',
    replace:
      '  document.body.replaceChildren();\n  const current = useCurrentWorkspace();',
  },
  noConsoleErrors: {
    does: 'Opening a session logs an error',
    file: 'packages/client/src/sessions/Working.tsx',
    find: '  const Cup = pick(CUPS);',
    replace:
      "  console.error(new Error('Planted'));\n  const Cup = pick(CUPS);",
  },
  noUncaughtErrors: {
    does: 'A working session rejects a promise that nothing handles',
    file: 'packages/client/src/sessions/Working.tsx',
    find: '  const Cup = pick(CUPS);',
    replace:
      "  void Promise.reject(new Error('Planted'));\n  const Cup = pick(CUPS);",
  },
  noHttpErrorCodes: {
    does: 'The server answers the home page with a 500',
    file: 'packages/server/src/serve.ts',
    find: '    fetch: fallback,',
    replace:
      "    fetch: async (req) =>\n      new URL(req.url).pathname === '/'\n        ? new Response((await fallback!(req)).body, { status: 500, headers: { 'content-type': 'text/html' } })\n        : fallback!(req),",
  },
} satisfies Record<string, Bug>;
