import type { Focus, StoryParity } from '../compare/types';

// The commands in compare/commands.ts, as the page sees them.
declare module 'vitest/browser' {
  interface BrowserCommands {
    compareStory: (slug: string) => Promise<StoryParity>;
    parityFocus: () => Promise<Focus | undefined>;
  }
}
