import { isExpiredSignIn } from '@bica/shared/model-errors';

/** What went wrong, as text: an Error's message, or the thrown value itself. */
export function errorText(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

/** Rejects what the user called off themselves, so there's nothing to report. */
export class Cancelled extends Error {}

/**
 * Provider errors arrive as one string, often a status and a raw JSON body:
 * `402 {"error":{"message":"…"}}`. This pulls out the line worth reading and
 * keeps the body, pretty printed, for the details.
 */
export function readError(raw: string): {
  status?: string;
  message: string;
  details?: string;
  signIn?: boolean;
  offline?: boolean;
} {
  const text = raw.trim();
  const offline = networkError(text);
  if (offline) return { offline: true, message: offline, details: text };
  if (isExpiredSignIn(text)) {
    const readable = /sign-in expired or was revoked/i.test(text);
    return {
      signIn: true,
      // Errors saved before Sign in again moved onto the error keep the
      // old way there.
      message: readable
        ? text.replace(
            /Sign in again in Settings → Providers, then resend your prompt\./,
            'Sign in again to continue.',
          )
        : 'The provider sign-in expired or was revoked. Sign in again to continue.',
      details: readable ? undefined : text,
    };
  }
  const start = text.search(/[{[]/);
  const body = start < 0 ? undefined : parse(text.slice(start));
  const prefix = (start < 0 ? text : text.slice(0, start)).trim();
  const status = /^\d{3}\b/.exec(prefix)?.[0];
  if (body === undefined)
    return { status, message: status ? text.slice(3).trim() || text : text };
  const found = messageOf(body);
  const rest = prefix
    .slice(status?.length ?? 0)
    .replace(/[:\s]+$/, '')
    .trim();
  return {
    status,
    message: found ?? (rest || 'Request failed'),
    details: JSON.stringify(body, null, 2),
  };
}

/** A provider's HTTP status in words; the number stays beside it, to search for. */
export function statusTitle(status: string) {
  const code = Number(status);
  if (code === 401 || code === 403)
    return `Provider refused access (${status})`;
  if (code === 402) return `Provider wants payment (${status})`;
  if (code === 429) return `Rate limit reached (${status})`;
  if (code === 503 || code === 529) return `Provider overloaded (${status})`;
  if (code >= 500) return `Provider error (${status})`;
  return `Request failed (${status})`;
}

/**
 * Node and Bun report a dropped network as their socket error codes, as in
 * `Connection error.: getaddrinfo ENOTFOUND api.anthropic.com`. The codes
 * mean nothing to a reader; what happened to the connection does.
 */
function networkError(text: string) {
  const host = /\b(?:ENOTFOUND|EAI_AGAIN)\s+([\w.-]+)/.exec(text)?.[1];
  if (/\b(?:ENOTFOUND|EAI_AGAIN)\b|getaddrinfo/.test(text))
    return `No network: couldn't find ${host ?? 'the provider'}.`;
  if (/\bETIMEDOUT\b|timed? out/i.test(text))
    return 'The connection to the provider timed out.';
  if (
    /\b(?:ECONNRESET|ECONNABORTED|EPIPE)\b|socket connection was closed|socket hang up|other side closed/i.test(
      text,
    )
  )
    return 'The connection dropped while the model was answering.';
  if (/\bECONNREFUSED\b|fetch failed|network.?error/i.test(text))
    return "Couldn't reach the provider.";
}

function parse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

/** The first `message` string, looking under `error` before anything else. */
function messageOf(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const v = value as Record<string, unknown>;
  if (typeof v.error === 'string') return v.error;
  return (
    messageOf(v.error) ??
    (typeof v.message === 'string' ? v.message : undefined) ??
    (typeof v.detail === 'string' ? v.detail : undefined)
  );
}
