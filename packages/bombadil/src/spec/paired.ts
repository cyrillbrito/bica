// Fails the type check when a rule has no planted bug.
import { bugs, type Bug } from './bugs.ts';
import type * as rules from './rules.ts';

export const paired: Record<keyof typeof rules, Bug> = bugs;
