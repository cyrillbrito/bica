import type { PinnablePage } from './protocol';

/**
 * What makes two pages the same row in the sidebar: a file whatever its
 * view, a commit whatever file of it is open.
 */
export function pageKey(p: PinnablePage) {
  switch (p.kind) {
    case 'file':
      return ['file', p.projectId, p.cwd, p.path].join('\0');
    case 'commit':
      return ['commit', p.projectId, p.cwd, p.repo ?? '', p.hash].join('\0');
    case 'artifact':
      return ['artifact', p.name].join('\0');
    case 'outside':
      return ['outside', p.path].join('\0');
  }
}
