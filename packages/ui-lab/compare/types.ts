// Types the page and Node share: the parity test runs in the browser and
// gets these back from the commands in commands.ts.
export type Theme = 'light' | 'dark';
export type Size = 'desktop' | 'phone';
export type Side = 'ref' | 'ours';
/** Steps before measuring, for `bun run compare`. */
export type Flags = { hover?: string; press?: string; tab?: number };

/** What the parity test gets back for one story. */
export type StoryParity = {
  /** The parts.ts key that applied, shared by the stories it covers. */
  key: string | undefined;
  /** Differences no `accept` entry covers, one per line. */
  open: string[];
  /** `accept` patterns that matched nothing in this story. */
  stale: string[];
  accepted: number;
  shots: { env: string; pixels: number; ratio: number; sheet: string }[];
};

/** `bun run compare` sets this to look at one story closely. */
export type Focus = {
  slug: string;
  flags: Flags;
  sizes?: Size[];
  themes?: Theme[];
  all: boolean;
};
