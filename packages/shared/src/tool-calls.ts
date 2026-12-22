/**
 * A text's first line. In a script, that is the one after its `// @options`,
 * and a comment that has only begun to stream in is no line yet.
 */
export function firstLine(text: string, max = 120) {
  return text
    .replace(/^\s*(\/\/ *(@.*|$)\s*)?/, '')
    .split('\n', 1)[0]!
    .slice(0, max);
}

/** What the model says a call is for: its `summary`, or a script's first comment. */
export function callSummary({
  summary,
  code,
}: Record<string, unknown>): string | undefined {
  if (typeof summary === 'string' && summary.trim()) return summary;
  if (typeof code !== 'string') return undefined;
  return /^\/\/\s*(\S.*)/.exec(firstLine(code))?.[1];
}
