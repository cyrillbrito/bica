---
name: error-tracking-node
description: PostHog error tracking for Node.js
metadata:
  author: PostHog
  version: 1.72.0
---

# PostHog error tracking for Node.js

This skill helps you add PostHog error tracking to Node.js applications.

## Reference files

- `references/node.md` - Node.js error tracking installation
- `references/fingerprints.md` - Fingerprints
- `references/alerts.md` - Send error tracking alerts
- `references/monitoring.md` - Monitor and search issues
- `references/assigning-issues.md` - Assign issues to teammates
- `references/upload-source-maps.md` - Upload source maps
- `references/COMMANDMENTS.md` - Framework-specific rules the integration must follow

Consult the documentation for API details and framework-specific patterns.

## Key principles

- **Environment variables**: Always use environment variables for PostHog keys and host URLs. Never hardcode them.
- **Minimal changes**: Add error tracking alongside existing error handling. Don't replace or restructure existing error handling code.
- **Autocapture first**: Enable exception autocapture in the SDK initialization before adding manual captures.
- **Source maps**: Upload source maps so stack traces resolve to original source code, not minified bundles.
- **Manual capture for boundaries**: Use `captureException()` at error boundaries and catch blocks for errors that don't propagate to the global handler.

## Framework guidelines

- A missing PostHog configuration must never break the app — read keys optionally (never a required setting, and never with a format check such as a URL rule in an env schema, which a blank value fails at boot), guard init and capture behind their presence, and keep build and boot working with no PostHog environment set — but never silently: in development or debug builds fail loudly, using the language's idiomatic error, with the message "<VAR> variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once <VAR> is configured" (substituting the actual variable name); production stays a no-op. Only client code, in a browser or on a device, raises it as an error. Server-side code (a server, a worker, a module they load) logs that message as a warning outside production and keeps running, because an error there stops the process from booting for anyone without PostHog keys. A process another program launches, such as an MCP server on STDIO, has nobody watching it boot and no development build — it always writes the warning to stderr (never stdout, which can carry the protocol)
- Sending analytics must never fail or stall the app's own work. Where the app waits on a flush, handle any error it raises and keep the wait short. A long-running server or worker whose SDK sends in the background needs no flush after each capture
- posthog-node is the Node.js server-side SDK package name; posthog-js is browser-only, so use posthog-node on the server instead
- Include enableExceptionAutocapture: true in the PostHog constructor options
- Always pass a single options object to `posthog.capture({ distinctId, event, properties })` (or `posthog.capture({ event, properties })` inside `withContext`) — NEVER a bare string event name like browser `posthog-js` — in route handlers for meaningful user actions that create, update, or delete data
- Add posthog.captureException(err, { distinctId }) on posthog-node 6+ or posthog.captureException(err, distinctId) on 5.x (or posthog.captureException(err) inside withContext on both) in the application's error handler (e.g., Express error middleware, Fastify setErrorHandler, Koa app.on('error'))
- The SDK batches events and flushes asynchronously. await flush() or await shutdown() before letting that process exit. If unsure, set flushAt 1 and flushInterval 0.
- `posthog.capture()` enqueues synchronously and returns; the batched HTTP send happens afterwards. Treat every per-request handler as short-lived even when the framework feels like a server: Next.js / Nuxt / SvelteKit / Remix route handlers, serverless and edge functions, and Lambda are torn down per invocation before the send runs. Create the client with flushAt 1, flushInterval 0, requestTimeout 2000 and fetchRetryCount 0, then await the send before returning. Always use `await posthog.flush().catch(() => {})` for a shared/singleton client, `await posthog.shutdown()` for a per-request client. Never skip the awaited flush or risk the enqueued event being silently dropped.
- Never leave a flush uncaught or on default timeouts where the app waits on it. With defaults, `await posthog.flush()` rejects when PostHog is down, which fails a handler whose own work succeeded, and holds it for about 50 seconds when PostHog hangs. A long-running server or queue worker needs no flush per capture at all. Let it batch on the SDK default timeout and retries, and flush only at shutdown with a bounded wait such as `posthog.shutdown(3000)`. A module both of them load follows the handler rule
- Reverse proxy is NOT needed for server-side Node.js – only client-side JavaScript needs a proxy to avoid ad blockers
- Remember that source code is available in the node_modules directory
- Check package.json for type checking or build scripts to validate changes
- When identity comes from framework-bridged state (Inertia or SSR shared props, a serialized session), confirm the backend actually shares that field — add the share server-side if missing — before identifying from it
