// BoardUI's sources are fetched, not committed (`bun run reference`). Until
// then their imports type as `any`, so checks pass on a fresh clone; once
// fetched, the real files take precedence.
declare module '@/*';
