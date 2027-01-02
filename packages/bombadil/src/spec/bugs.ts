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
  /**
   * What the rule must have seen, when Bica has a bug of its own that breaks
   * the same rule. The run then goes on until it sees this one.
   */
  says?: string;
}

export const bugs = {
  fileLinkOpens: {
    does: 'A click on a path does nothing',
    file: 'packages/client/src/files/files.ts',
    find: '  if (!found) return;',
    replace: '  if (found) return;',
    says: 'path',
  },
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
  promptGetsReply: {
    does: 'A reply that starts with "Answer" never shows',
    file: 'packages/shared/src/transcript.ts',
    find: "if (block.type === 'text' && block.text.trim())",
    replace:
      "if (block.type === 'text' && block.text.trim() && !block.text.startsWith('Answer'))",
  },
  composerTakesTyping: {
    does: 'The composer is locked while the agent works',
    file: 'packages/client/src/sessions/Composer.tsx',
    find: 'readonly={dictating()}',
    replace: 'readonly={dictating() || props.busy}',
  },
  sendWakesWithText: {
    does: 'The send button sleeps until the twelfth letter',
    file: 'packages/client/src/sessions/Composer.tsx',
    find: 'const empty = () => !draft().text.trim() &&',
    replace: 'const empty = () => draft().text.trim().length < 12 &&',
  },
  scheduleWaitsForText: {
    does: 'Schedule can be picked with nothing typed',
    file: 'packages/client/src/sessions/Composer.tsx',
    find: '              title="More ways to send"\n              aria-haspopup="menu"',
    replace:
      '              title="More ways to send"\n              aria-haspopup="menu"\n              disabled={false}',
  },
  toolCallsShow: {
    does: 'Of several tool calls made at once, only the first shows',
    file: 'packages/shared/src/transcript.ts',
    find: 'last.calls.push(toolCall(block));',
    replace: 'void last.calls;',
  },
  changesShowEveryFile: {
    does: 'A new file with a space in its path is missing from Changes',
    file: 'packages/server/src/git/commands.ts',
    find: "result.entries.push({ kind: 'untracked', path: r.slice(2) });",
    replace:
      "void (r.slice(2).includes(' ') || result.entries.push({ kind: 'untracked', path: r.slice(2) }));",
  },
  resizingKeepsPageWhole: {
    does: 'The sidebar can be dragged over nearly the whole page',
    file: 'packages/client/src/ui/layout.ts',
    find: 'return Math.max(col.min, Math.min(col.max, viewport() - MIN_MAIN - other));',
    replace: 'return viewport() - 40;',
  },
  noProviderOpensSetup: {
    does: 'Without a provider, the home page just opens',
    file: 'packages/client/src/routes/index.tsx',
    find: 'if (fresh) navigate(',
    replace: 'if (fresh && false) navigate(',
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
