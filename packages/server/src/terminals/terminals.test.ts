import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises';
import { join } from 'node:path';
import {
  fauxAssistantMessage,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux';

import { connect, launch, startBica, type Bica } from '../testing/bica';

// Terminals run in Rex. These tests start a server of their own, so they
// never touch the user's, and skip when the `rex` command isn't installed.
const rex = Bun.which('rex');

let bica: Bica;
let folder: string;
let socket: string;
let server: Bun.Subprocess | undefined;
beforeAll(async () => {
  if (!rex) return;
  // In /tmp, since a socket's path can't be long.
  folder = await realpath(await mkdtemp('/tmp/bica-rex-'));
  socket = `unix://${folder}/rex.sock`;
  server = Bun.spawn(
    [
      rex,
      'server',
      'run',
      '--listen',
      socket,
      '--state-dir',
      join(folder, 'state'),
    ],
    {
      // Without the user's own Rex settings.
      env: { PATH: process.env.PATH, HOME: folder },
      stdout: 'ignore',
      stderr: 'ignore',
    },
  );
  bica = await startBica({ rex: socket });
  await (
    await bica.connect()
  )
    .watch('terminals', {})
    .until((l) => l.rex, 10_000);
}, 15_000);
afterAll(async () => {
  await bica?.stop();
  // Nothing to save, and a polite stop can wait for good on the crashed Bica.
  server?.kill('SIGKILL');
  await server?.exited;
  if (folder) await rm(folder, { recursive: true, force: true });
}, 15_000);

test.skipIf(!rex)('a terminal streams its output and takes input', async () => {
  const tab = await bica.connect();
  const ref = await bica.project(tab);
  const id = await tab.request('terminal.create', {
    ...ref,
    // No echo: each keystroke shows once, as cat prints it.
    command: 'stty -echo; printf "héllo 🌈\\n"; cat',
  });
  const screen = tab.watch('terminal', { id });
  // Not the command line's own echo, typed ahead before the shell was ready.
  await screen.until((t) => t?.output.includes('héllo 🌈\r\n'));
  // Sent again after a lost reply, it types once.
  const resent = crypto.randomUUID();
  await tab.request('terminal.input', { id, data: 'ping 🌈\n' }, resent);
  await tab.request('terminal.input', { id, data: 'ping 🌈\n' }, resent);
  await tab.request('terminal.input', { id, data: 'end\n' });
  const after = await screen.until((t) => t?.output.includes('end'));
  expect(after!.output.split('ping 🌈').length - 1).toBe(1);
  await tab.request('terminal.remove', { id });
  await tab
    .watch('terminals', {})
    .until((l) => !l.terminals.some((t) => t.id === id));
});

test.skipIf(!rex)(
  'archiving a session closes the terminals it leads, and leaves the ones detached from it',
  async () => {
    const tab = await bica.connect();
    const { projectId } = await bica.project(tab, 'archive-terminals');
    const start = (name: string) =>
      fauxAssistantMessage(
        fauxToolCall('terminal_start', {
          name,
          command: 'cat',
          wait: 0,
          summary: 'Start a server',
        }),
        { stopReason: 'toolUse' },
      );
    bica.reply(
      start('keep me'),
      start('close me'),
      fauxAssistantMessage('Both running'),
    );
    const { id } = await tab.request('session.create', {
      projectId,
      prompt: 'Start two servers',
      requestId: crypto.randomUUID(),
    });
    const terminals = tab.watch('terminals', {});
    const list = await terminals.until(
      (l) => l.terminals.filter((t) => t.parent === id).length === 2,
      10_000,
    );
    await tab
      .watch('sessions', {})
      .until((l) => l.some((s) => s.id === id && s.status === 'done'));

    await tab.request('terminal.detach', {
      id: list.terminals.find((t) => t.title === 'keep me')!.id,
    });
    await tab.request('session.archive', { id, archived: true });
    const left = await terminals.until(
      (l) => !l.terminals.some((t) => t.title === 'close me'),
    );
    expect(left.terminals.find((t) => t.title === 'keep me')?.status).toBe(
      'running',
    );
    for (const t of left.terminals)
      await tab.request('terminal.remove', { id: t.id });
  },
  20_000,
);

test.skipIf(!rex)(
  'a long terminal_read wait ends at its text, when a message arrives, or when another session interrupts the command',
  async () => {
    const tab = await bica.connect();
    const ref = await bica.project(tab, 'long-wait');
    const read = (id: string, until?: string) =>
      fauxAssistantMessage(
        fauxToolCall('terminal_read', {
          id,
          wait: 600,
          ...(until && { until }),
          summary: 'Wait for the job',
        }),
        { stopReason: 'toolUse' },
      );
    const sessions = tab.watch('sessions', {});
    const done = (id: string) =>
      sessions.until(
        (l) => l.some((s) => s.id === id && s.status === 'done'),
        10_000,
      );
    // The transcript shows the read as running once it waits.
    const reading = (id: string) =>
      tab.watch('conversation', { id }).until((c) =>
        (
          c?.docs['pi.live'] as {
            tools?: { name: string; status: string }[];
          }
        )?.tools?.some(
          (t) => t.name === 'terminal_read' && t.status === 'running',
        ),
      );
    const terminals = tab.watch('terminals', {});
    // Rex sees a command run about once a second.
    const busy = (id: string) =>
      terminals.until(
        (l) => l.terminals.find((t) => t.id === id)?.busy === true,
      );

    const ready = await tab.request('terminal.create', {
      ...ref,
      command: 'sleep 2; echo READY; sleep 600',
    });
    bica.reply(read(ready, 'READY'), fauxAssistantMessage('It is ready'));
    const { id: first } = await tab.request('session.create', {
      projectId: ref.projectId,
      prompt: 'Wait until ready',
      requestId: crypto.randomUUID(),
    });
    await done(first);

    const stuck = await tab.request('terminal.create', {
      ...ref,
      command: 'sleep 600',
    });
    await busy(stuck);
    bica.reply(read(stuck), fauxAssistantMessage('Stopped waiting'));
    const { id: second } = await tab.request('session.create', {
      projectId: ref.projectId,
      prompt: 'Wait for the job',
      requestId: crypto.randomUUID(),
    });
    await reading(second);
    await tab.request('session.submit', {
      id: second,
      prompt: 'Never mind',
      requestId: crypto.randomUUID(),
      whenBusy: 'steer',
    });
    await done(second);

    // Sent while the agent still writes the call, before the wait starts.
    const writing = bica.hold(read(stuck));
    bica.reply(fauxAssistantMessage('Stopped waiting'));
    const { id: early } = await tab.request('session.create', {
      projectId: ref.projectId,
      prompt: 'Wait for the job',
      requestId: crypto.randomUUID(),
    });
    await writing.started;
    await tab.request('session.submit', {
      id: early,
      prompt: 'Never mind',
      requestId: crypto.randomUUID(),
      whenBusy: 'steer',
    });
    writing.release();
    await done(early);

    // Send now on a queued prompt steers too.
    bica.reply(read(stuck), fauxAssistantMessage('Stopped waiting'));
    const { id: queuer } = await tab.request('session.create', {
      projectId: ref.projectId,
      prompt: 'Wait for the job',
      requestId: crypto.randomUUID(),
    });
    await reading(queuer);
    await tab.request('session.submit', {
      id: queuer,
      prompt: 'Never mind',
      requestId: crypto.randomUUID(),
      whenBusy: 'followUp',
    });
    const view = await tab
      .watch('conversation', { id: queuer })
      .until(
        (c) =>
          (c?.docs['pi.inbox'] as { items?: unknown[] } | undefined)?.items
            ?.length,
      );
    const [item] = (view!.docs['pi.inbox'] as { items: { id: unknown }[] })
      .items;
    await tab.request('session.push', {
      id: queuer,
      submission: Number(item!.id),
    });
    await done(queuer);

    // So does a voice call's handoff.
    bica.reply(read(stuck), fauxAssistantMessage('Stopped waiting'));
    const { id: caller } = await tab.request('session.create', {
      projectId: ref.projectId,
      prompt: 'Wait for the job',
      requestId: crypto.randomUUID(),
    });
    await reading(caller);
    const { voiceSession } = await import('../voice/session');
    const call = await voiceSession(caller);
    expect((await call.ask('Never mind')).text).toBe('Stopped waiting');

    const stopped = await tab.request('terminal.create', {
      ...ref,
      command: 'sleep 600',
    });
    await busy(stopped);
    bica.reply(read(stopped));
    const { id: waiting } = await tab.request('session.create', {
      projectId: ref.projectId,
      prompt: 'Wait for the job',
      requestId: crypto.randomUUID(),
    });
    await reading(waiting);
    bica.reply(
      fauxAssistantMessage(
        fauxToolCall('terminal_send', {
          id: stopped,
          input: '',
          interrupt: true,
          wait: 0,
          summary: 'Stop the job',
        }),
        { stopReason: 'toolUse' },
      ),
      // One answer each, whichever session asks first.
      fauxAssistantMessage('Done'),
      fauxAssistantMessage('Done'),
    );
    const { id: stopper } = await tab.request('session.create', {
      projectId: ref.projectId,
      prompt: 'Stop the job',
      requestId: crypto.randomUUID(),
    });
    await done(stopper);
    await done(waiting);
    for (const id of [ready, stuck, stopped])
      await tab.request('terminal.remove', { id });
  },
  30_000,
);

test.skipIf(!rex)(
  'a terminal an agent opens with the rex CLI in bash shows under its workspace, with no parent',
  async () => {
    const tab = await bica.connect();
    const ref = await bica.project(tab, 'rex-cli');
    bica.reply(
      fauxAssistantMessage(
        fauxToolCall('bash', {
          command: 'rex run --focus=false --label from-bash -- sleep 600',
          summary: 'Open a terminal with rex',
        }),
        { stopReason: 'toolUse' },
      ),
      fauxAssistantMessage('Opened'),
    );
    await tab.request('session.create', {
      projectId: ref.projectId,
      prompt: 'Open a terminal with rex',
      requestId: crypto.randomUUID(),
    });
    const list = await tab
      .watch('terminals', {})
      .until((l) => l.terminals.some((t) => t.title === 'from-bash'), 10_000);
    const t = list.terminals.find((t) => t.title === 'from-bash')!;
    expect(t.cwd).toBe(ref.cwd);
    expect(t.parent).toBeNull();
    await tab.request('terminal.remove', { id: t.id });
  },
  20_000,
);

test.skipIf(!rex)(
  'a terminal keeps running, with its output and parent, across a Bica restart',
  async () => {
    const root = join(folder, 'restart');
    const first = await launch(root, 'start-terminal', socket);
    const cwd = join(root, 'project');
    await mkdir(cwd);
    let id: string;
    let terminal: string;
    try {
      const tab = await connect(first.port);
      const projectId = await tab.request('project.add', { path: cwd });
      ({ id } = await tab.request('session.create', {
        projectId,
        prompt: 'Start the server',
        requestId: crypto.randomUUID(),
      }));
      const list = await tab
        .watch('terminals', {})
        .until((l) => l.terminals.some((t) => t.parent === id), 10_000);
      terminal = list.terminals.find((t) => t.parent === id)!.id;
      await tab
        .watch('terminal', { id: terminal })
        .until((o) => o?.output.includes('BEFORE'));
      // A run cut off here would start the terminal again after the restart.
      await tab
        .watch('sessions', {})
        .until((l) => l.some((s) => s.id === id && s.status === 'done'));
    } finally {
      await first.crash();
    }

    const second = await launch(root, 'start-terminal', socket);
    try {
      const again = await connect(second.port);
      const back = await again
        .watch('terminals', {})
        .until((l) => l.terminals.some((t) => t.id === terminal), 10_000);
      expect(back.terminals.find((t) => t.id === terminal)?.parent).toBe(id);
      const screen = again.watch('terminal', { id: terminal });
      await screen.until((o) => o?.output.includes('BEFORE'));
      await again.request('terminal.input', {
        id: terminal,
        data: 'AFTER\n',
      });
      await screen.until((o) => o?.output.includes('AFTER'));
      await again.request('terminal.remove', { id: terminal });
    } finally {
      await second.stop();
    }
  },
  30_000,
);
