/** The user doc on what telemetry sends and how to turn it off. */
export const TELEMETRY_DOCS = 'https://bica.sh/docs/reference/telemetry/';

/** A machine's name on a tailnet, such as `studio.tail1a2b.ts.net`. */
export const TAILNET_HOST = /\b(?:[\w-]+\.)+ts\.net\b/gi;

// What may never leave the machine inside text: file paths, which name the
// user, their projects, and their files, the machine's tailnet name, emails,
// and keys (docs/telemetry.md).
const RULES: [RegExp, string][] = [
  // Before hosts, so `name@machine.tailnet.ts.net` goes whole. The last part
  // must be letters, so versions such as `pkg@1.2.3` stay.
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/gi, '<email>'],
  // Paths may hold spaces where something closes them: a stack frame's
  // `(path:line:col)`, or quotes.
  [/(?<=\()(?:~|\/(?![/$])|[a-z]:[\\/])[^()\n]*?(?=:\d+:\d+\)|\))/gi, '<path>'],
  [
    /(?<=(['"`]))(?:~|\/(?![/$])|[a-z]:[\\/])[^'"`\n]*?[\\/][^'"`\n]*?(?=\1)/gi,
    '<path>',
  ],
  // A Windows path, with either slash.
  [/(?<=^|[\s'"`(\[=,:@<>]|file:\/\/\/)[a-z]:[\\/][^\s'"`:)\]]+/gi, '<path>'],
  // Any other absolute or home path of two parts or more, at the start of a
  // word or after `file://`. A URL's path follows its `//host`, so it stays,
  // and so do Bica's own frames, already made relative as `bica/...`, and
  // the binary's in `/$bunfs/`.
  [
    /(?<=^|[\s'"`(\[=,:@<>]|file:\/\/)(?:~|\/(?![/$]))[^\s'"`:)\]]*\/[^\s'"`:)\]]+/g,
    '<path>',
  ],
  [TAILNET_HOST, '<host>'],
  [
    /\b(?:sk|phc|phx|phs|ghp|gho|ghs|github_pat|xox[abpr])[-_][\w-]{12,}/g,
    '<key>',
  ],
];

/** Text with paths, tailnet hosts, emails, and keys replaced, cut to at most `max` long. */
export function scrubSecrets(text: string, max = 2000) {
  let out = text;
  for (const [pattern, to] of RULES) out = out.replace(pattern, to);
  return out.length > max ? `${out.slice(0, max)}…` : out;
}

/** PostHog's EU cloud, where events go unless a host is set. */
export const DEFAULT_POSTHOG_HOST = 'https://eu.i.posthog.com';

/**
 * The hosts of one PostHog project. PostHog Cloud serves events, its scripts,
 * and its app from three hosts; any other host, such as a self-hosted PostHog
 * or a fake one in a test, serves all three itself.
 */
export function posthogHosts(host: string) {
  const origin = new URL(host || DEFAULT_POSTHOG_HOST).origin;
  const cloud = /^https:\/\/(eu|us)\.i\.posthog\.com$/.exec(origin)?.[1];
  return {
    ingest: origin,
    assets: cloud ? `https://${cloud}-assets.i.posthog.com` : origin,
    app: cloud ? `https://${cloud}.posthog.com` : origin,
  };
}
