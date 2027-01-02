// What is in Bica when a run starts: two projects, and a session in each state.
import { join } from 'node:path';
import type { SessionStatus } from '@bica/shared/protocol';
import type { Bica } from '@bica/server/src/testing/bica';

import { INSTANT, PROMPTS } from './model';
import { FILES } from './spec/links';

const LONG_TURNS = 30;

export async function seed(bica: Bica) {
  const tab = await bica.connect();
  const sessions = tab.watch('sessions', {});
  // A git repo with a commit and changes of each kind, and an empty project.
  // The home page starts in the first.
  const { projectId, cwd } = await bica.project(tab, 'demo');
  await bica.project(tab, 'notes');
  await repo(cwd);

  const start = async (prompt: string, ends: SessionStatus) => {
    const { id } = await tab.request('session.create', {
      projectId,
      prompt,
      requestId: crypto.randomUUID(),
      // These states need the fake model, whichever one the run uses.
      choice: { model: INSTANT, thinkingLevel: 'off' },
    });
    await reaches(id, ends);
    return id;
  };
  const reaches = (id: string, status: SessionStatus) =>
    sessions.until(
      (all) => all.some((s) => s.id === id && s.status === status),
      20_000,
    );

  const long = await start(`${PROMPTS.long} 1`, 'done');
  const transcript = tab.watch('conversation', { id: long });
  for (let n = 2; n <= LONG_TURNS; n++) {
    await tab.request('session.submit', {
      id: long,
      prompt: `${PROMPTS.long} ${n}`,
      requestId: crypto.randomUUID(),
    });
    await transcript.until((c) =>
      JSON.stringify(c).includes(`${PROMPTS.long} ${n}`),
    );
    await reaches(long, 'done');
  }
  await start(PROMPTS.links, 'done');
  await start(PROMPTS.leads, 'done');
  await start(PROMPTS.done, 'done');
  await start(PROMPTS.fails, 'error');
  await start(PROMPTS.asks, 'waiting');
  await start(PROMPTS.working, 'running');
  tab.socket.close();
}

async function repo(cwd: string) {
  await Bun.write(join(cwd, 'readme.md'), '# Demo\n');
  await Bun.write(join(cwd, 'old.txt'), 'Goes away\n');
  await Bun.write(join(cwd, 'old name.txt'), 'Moves\n');
  for (const [path, text] of Object.entries(FILES)) await Bun.write(path, text);
  await Bun.$`git init -q && git add . && git commit -qm "feat: first version"`.cwd(
    cwd,
  );
  await Bun.write(join(cwd, 'readme.md'), '# Demo\n\nNow with more words.\n');
  await Bun.write(join(cwd, 'src/new file.ts'), 'export const added = true;\n');
  await Bun.$`rm old.txt && git mv ${'old name.txt'} ${'new name.txt'}`.cwd(
    cwd,
  );
}
