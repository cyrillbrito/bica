// Errors we know about and haven't fixed. The error rules let these through,
// and each run counts them, so a new error still breaks a rule. Match as little
// as you can, and delete an entry once its bug is fixed.
export const known: { finding: string; pattern: RegExp }[] = [
  {
    finding:
      'Closing the Schedule dialog without saving logs "Not scheduled" as an error',
    pattern: /^Error: Not scheduled/,
  },
  {
    finding:
      'NotReadyError from useGitStatus when the Files tab opens, cause unknown',
    pattern: /NotReadyError[^]*at useGitStatus[^\n]*\n\s*at FilesTab\b/,
  },
];

export function unknown(errors: string[]) {
  return errors.filter((e) => !known.some(({ pattern }) => pattern.test(e)));
}
