import type { DreamProposal } from '@bica/shared/protocol';

import type { Mode } from './data';

const DAY = 24 * 60 * 60_000;
const LOGS = '/Users/aleksandra/.bica/data/dreams';

function night(daysAgo: number) {
  const d = new Date(Date.now() - daysAgo * DAY);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function proposal(
  id: string,
  target: string,
  message: string,
  why: string,
  patch: string,
  more: Partial<DreamProposal> = {},
): DreamProposal {
  const n = more.night ?? night(0);
  return {
    id,
    target,
    night: n,
    message,
    why,
    patch,
    base: target === 'user' ? undefined : 'main',
    status: 'pending',
    session: 'demo-dream',
    log: `${LOGS}/${target}/${n}.md`,
    ...more,
  };
}

const BUN = `diff --git a/AGENTS.md b/AGENTS.md
index 3b18e51..9d2a4c7 100644
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -12,7 +12,7 @@ It runs on the dev machine as a Mac app, and works from the iPhone app or any browser.
 ## Commands
 
-- \`npm test\` runs the tests.
+- \`bun run test\` runs the tests, each file in its own process. \`bun test <path>\` runs one file.
 - \`bun run checks\` runs every check: types, lint, the format check, and the tests.
 - \`bun run dev\` is the dev server.
`;

const PORTS = `diff --git a/AGENTS.md b/AGENTS.md
index 9d2a4c7..1f0e7aa 100644
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -40,9 +40,6 @@ Each package owns its scripts.
 - Ports: 3141 for the Mac app's server, 3142 for Vite in dev, 3143 for the dev server.
-
-## Old ports
-
-Before the move to Bun, the dev server ran on 3000 and the socket on 3001. Some old scripts still mention them.
 
 ## Next
`;

const SKILL = `diff --git a/.agents/skills/release/SKILL.md b/.agents/skills/release/SKILL.md
new file mode 100644
index 0000000..5c1d0b2
--- /dev/null
+++ b/.agents/skills/release/SKILL.md
@@ -0,0 +1,9 @@
+---
+name: release
+description: Tag and publish a release. Use when the user asks to ship a version.
+---
+
+1. Run \`bun run checks\`.
+2. Bump the version in \`package.json\`.
+3. Tag it \`v<version>\` and push the tag; never push \`main\` itself.
+4. Write the release notes from the commits since the last tag.
`;

const SHORT = `diff --git a/AGENTS.md b/AGENTS.md
index 0a1b2c3..4d5e6f7 100644
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -1,6 +1,6 @@
 # Me
 
-Explain your reasoning in detail before every answer.
+Answer first, in a few lines. Explain only when asked.
 Use British spelling.
`;

/** The Dreams page's proposals for a test data mode. */
export function fixtureProposals(mode: Mode): DreamProposal[] {
  const demo = [
    proposal(
      'a1c0ffee',
      'project:bica',
      'docs: run the tests with bun',
      'The user corrected npm to bun in sessions 4211 and 4290.',
      BUN,
    ),
    proposal(
      'b2c0ffee',
      'project:bica',
      'docs: drop the old ports section',
      'The ports it names were gone, and an agent tried port 3000 in 4302.',
      PORTS,
    ),
    proposal(
      'c3c0ffee',
      'project:blog',
      'skill: release steps',
      'The same four release steps were done by hand in 3990, 4105, and 4250.',
      SKILL,
      { night: night(2) },
    ),
    proposal(
      'd4c0ffee',
      'user',
      'docs: answer first, briefly',
      'Replies were too long in bica, blog, and Ada, on 3 nights.',
      SHORT,
    ),
  ];
  const long =
    'Across sessions 4211, 4290, 4302, 4377, 4401, and 4415 the user had to correct the agent about the same command, quoting the instructions back to it each time, which suggests the line about it is buried under the old setup notes, so this moves it to the top of Commands and removes the paragraph that contradicts it, as the tree shows the old script is gone.';
  const worst = [
    proposal(
      'w1000001',
      'project:nw',
      'docs: say which of the three onboarding services owns the session token refresh, since agents kept editing the wrong one',
      long,
      BUN + SKILL + PORTS,
    ),
    proposal('w1000002', 'project:nw', 'x', '', SHORT, {
      status: 'conflicting',
      night: night(6),
    }),
    proposal(
      'w1000003',
      'project:cjk',
      'docs: 用 pnpm 运行测试',
      '用户在会话 512 和 519 中纠正了命令。',
      BUN,
    ),
    proposal(
      'w1000004',
      'project:gone',
      'docs: a project that was removed',
      'Its project is gone, so it can only be dismissed.',
      PORTS,
      { status: 'conflicting' },
    ),
    proposal('w1000005', 'user', 'docs: answer first, briefly', long, SHORT, {
      log: `${LOGS}/user/a/very/deep/folder/that/goes/on/and/on/${night(0)}.md`,
    }),
  ];
  if (mode === 'empty') return [];
  if (mode === 'one') return demo.slice(0, 1);
  if (mode === 'worst') return worst;
  if (mode === 'huge')
    return Array.from({ length: 200 }, (_, i) =>
      proposal(
        `huge${i}`,
        i % 7 ? `project:${['bica', 'blog', 'nw', 'shop'][i % 4]}` : 'user',
        `docs: proposal ${i + 1}`,
        `Seen in session ${4000 + i}.`,
        BUN,
      ),
    );
  return demo;
}
