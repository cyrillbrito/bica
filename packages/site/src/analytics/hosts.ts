// The PostHog hosts for one project, shared by the page script (PostHog.astro)
// and the Worker that relays it (relay.ts).

export { posthogHosts } from '@bica/shared/telemetry';

// The path on bica.sh that the Worker relays to PostHog. Blockers match
// names such as /posthog or /analytics, so it borrows the app's word.
export const relayPath = '/relay';
