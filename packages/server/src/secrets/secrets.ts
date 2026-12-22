import { jsonFile } from '../storage';

/*
 * Secrets you type into a form's secret field (docs/requests.md). They go
 * from the card to this file, never into the transcript or the model's
 * context. Commands the agent runs get them as environment variables, and
 * tool output has their values blanked before the model reads it.
 */

type Stored = Record<string, { value: string; savedAt: number }>;

const file = jsonFile<Stored>('secrets.json', {
  initial: () => ({}),
  secret: true,
});

// Shorter values would blank common words and numbers.
const MIN_BLANKED = 6;

/** Saves a secret under its variable name, replacing an older value. */
export async function saveSecret(name: string, value: string) {
  await file.update((d) => {
    d[name] = { value, savedAt: Date.now() };
  });
}

/** Every secret as an environment variable, for the agent's commands. */
export function secretEnv(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(file.read()).map(([name, s]) => [name, s.value]),
  );
}

/** `text` with every secret's value replaced by its variable's name. */
export function blank(text: string) {
  let out = text;
  for (const [name, { value }] of Object.entries(file.read()))
    if (value.length >= MIN_BLANKED && out.includes(value))
      out = out.replaceAll(value, `[secret $${name}]`);
  return out;
}

export function hasSecrets() {
  return Object.keys(file.read()).length > 0;
}
