import type { Pin, Project } from '@bica/shared/protocol';

import type { Mode } from './data';

/** The pins for a test data mode, in its first project. */
export function fixturePins(mode: Mode, projects: Project[]): Pin[] {
  const project = projects[0];
  if (!project) return [];
  const ref = { projectId: project.id, cwd: project.path };
  const file = (path: string, more: Partial<Pin> = {}) =>
    ({ ...ref, kind: 'file', path, view: 'file', ...more }) as Pin;
  if (mode === 'demo')
    return [
      file('docs/architecture.md'),
      file('server/src/terminals.ts', { view: 'changes' }),
      {
        ...ref,
        kind: 'commit',
        hash: '9f3c2a1',
        title: 'Show unread sessions in the tab title',
      },
      { kind: 'artifact', name: 'q3-sales', title: 'Q3 sales' },
    ];
  if (mode === 'worst')
    return [
      file(
        'packages/web/src/features/session-export/components/RestoreExportOfArchivedSessionsWithUnicodeTitlesDialog.tsx',
      ),
      file('docs/old-plan.md', { missing: true }),
      file('x'),
      file('文档/修复侧边栏溢出.md'),
      {
        ...ref,
        kind: 'commit',
        hash: '9f3c2a19f3c2a19f3c2a19f3c2a19f3c2a19f3c2',
      },
      ...Array.from({ length: 30 }, (_, i) => file(`src/part-${i + 1}.ts`)),
      {
        kind: 'artifact',
        name: 'x',
        title:
          'Quarterly revenue, churn, and retention across every region, product line, and pricing plan',
      },
      { kind: 'outside', path: '/private/tmp/report.html', missing: true },
    ];
  if (mode === 'huge')
    return Array.from({ length: 300 }, (_, i) => file(`src/part-${i}.ts`));
  return [];
}
