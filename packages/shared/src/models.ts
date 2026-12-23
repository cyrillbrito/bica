/**
 * One key for a model wherever it comes from: `claude-opus-4-7` for
 * Anthropic's `claude-opus-4-7`, OpenRouter's `anthropic/claude-opus-4.7`,
 * and Bedrock's `us.anthropic.claude-opus-4-7`. The picker lists a model
 * once by it, and a session that loses its provider moves to another with
 * the same key. Batch variants keep their suffix, so they stay apart.
 */
export function sameModelKey(id: string) {
  const name = id.slice(id.lastIndexOf('/') + 1);
  // Bedrock's own ids add a region, the vendor, and an API version.
  const bedrock = name.match(
    /^(?:(?:us|eu|au|jp|apac|global)\.)?anthropic\.(.+?)(?:-v\d+(?::\d+)?)?$/,
  );
  return (bedrock?.[1] ?? name)
    .replace(/-\d{8}$/, '')
    .replaceAll('.', '-')
    .toLowerCase();
}
