import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Context } from '@earendil-works/pi-ai';
import {
  fauxAssistantMessage,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux';

import { shows, startBica, type Bica, type Tab } from '../testing/bica';

let bica: Bica;
beforeAll(async () => {
  bica = await startBica();
  bica.reply(...Array.from({ length: 100 }, () => route));
});
afterAll(() => bica?.stop());

function firstPrompt(context: Context) {
  const first = context.messages.find((m) => m.role === 'user')?.content;
  return typeof first === 'string' ? first : JSON.stringify(first ?? '');
}

// A child session's task comes with its parent's label in front.
function task(context: Context) {
  return firstPrompt(context).replace(/^\[Message from [^\]]*\] /, '');
}

let script: Record<string, unknown[]> = {};

/**
 * One fake model for every session, answering by whose run it is: `script`
 * maps how the session's first prompt starts to its answers, in order; once
 * they run out, the session answers "Noted".
 */
function route(context: Context, options?: { signal?: AbortSignal }) {
  const key = Object.keys(script).find((k) => task(context).startsWith(k));
  const next = key ? script[key]!.shift() : undefined;
  if (next === undefined) return fauxAssistantMessage('Noted');
  if (typeof next === 'function') return next(context, options?.signal);
  return typeof next === 'string'
    ? fauxAssistantMessage(next)
    : (next as ReturnType<typeof fauxAssistantMessage>);
}

function sessionsOf(tab: Tab) {
  return tab.watch('sessions', {});
}

async function settled(tab: Tab, ...ids: string[]) {
  await sessionsOf(tab).until((l) =>
    ids.every((id) =>
      l.some(
        (s) => s.id === id && s.status !== 'running' && s.status !== 'retrying',
      ),
    ),
  );
}

test('a child session reports each turn to its parent, with what the user told it, until the user detaches it', async () => {
  const tab = await bica.connect();
  const { projectId } = await bica.project(tab, 'children');
  script = {
    Lead: [
      fauxAssistantMessage(
        fauxToolCall('session_start', {
          prompt: 'Childwork: pick a colour',
          summary: 'Start a child session',
        }),
        { stopReason: 'toolUse' },
      ),
      'Child started',
    ],
    Childwork: ['First pick: red', 'Second pick: blue', 'Third pick: green'],
  };
  const { id: parent } = await tab.request('session.create', {
    projectId,
    prompt: 'Lead the colour work',
    requestId: crypto.randomUUID(),
  });
  const list = await sessionsOf(tab).until((l) =>
    l.some((s) => s.parent === parent),
  );
  const child = list.find((s) => s.parent === parent)!.id;
  // Shown as a message from the parent, not as the user's prompt.
  await tab
    .watch('conversation', { id: child })
    .until((c) => shows(c, 'bica.sent'));
  const parentChat = tab.watch('conversation', { id: parent });
  await parentChat.until((c) => shows(c, 'First pick: red'));

  // Writing to a child session leaves it with its parent, which hears the user's words.
  await settled(tab, child);
  await tab.request('session.submit', {
    id: child,
    prompt: 'Go for something cooler',
    requestId: crypto.randomUUID(),
  });
  await parentChat.until(
    (c) => shows(c, 'Go for something cooler') && shows(c, 'Second pick: blue'),
  );

  await settled(tab, child, parent);
  await tab.request('session.detach', { id: child });
  await parentChat.until((c) => shows(c, 'detached'));
  await sessionsOf(tab).until((l) =>
    l.some((s) => s.id === child && s.parent === null),
  );
  await settled(tab, parent);
  await tab.request('session.submit', {
    id: child,
    prompt: 'One more',
    requestId: crypto.randomUUID(),
  });
  await tab
    .watch('conversation', { id: child })
    .until((c) => shows(c, 'Third pick: green'));
  await settled(tab, child, parent);
  expect(shows(parentChat.value, 'Third pick: green')).toBe(false);
});

test('a child session that messages its parent mid-turn still reports the end of that turn', async () => {
  const tab = await bica.connect();
  const { projectId } = await bica.project(tab, 'mid-turn');
  script = {
    Chief: [
      fauxAssistantMessage(
        fauxToolCall('session_start', {
          prompt: 'Worker: sort the list',
          summary: 'Start a child session',
        }),
        { stopReason: 'toolUse' },
      ),
      'Worker started',
    ],
    Worker: [
      (context: Context) =>
        fauxAssistantMessage(
          fauxToolCall('session_send', {
            id: /\(session (\d+)\) started this session/.exec(
              firstPrompt(context),
            )![1],
            message: 'Going with ascending order',
            summary: 'Tell the parent',
          }),
          { stopReason: 'toolUse' },
        ),
      'Sorted ascending, all done',
    ],
  };
  const { id: parent } = await tab.request('session.create', {
    projectId,
    prompt: 'Chief of sorting',
    requestId: crypto.randomUUID(),
  });
  await tab
    .watch('conversation', { id: parent })
    .until(
      (c) =>
        shows(c, 'Going with ascending order') &&
        shows(c, 'Sorted ascending, all done'),
    );
});

test('a parent hears each answer of a child session with more prompts queued, and what the user asked for it', async () => {
  const tab = await bica.connect();
  const { projectId } = await bica.project(tab, 'queued-child');
  const first = Promise.withResolvers<void>();
  const second = Promise.withResolvers<void>();
  script = {
    Lead: [
      fauxAssistantMessage(
        fauxToolCall('session_start', {
          prompt: 'Queuework: name a colour',
          summary: 'Start a child session',
        }),
        { stopReason: 'toolUse' },
      ),
      'Child started',
    ],
    Queuework: [
      async () => {
        await first.promise;
        return fauxAssistantMessage('It is red');
      },
      async () => {
        await second.promise;
        return fauxAssistantMessage('It is blue');
      },
    ],
  };
  const { id: parent } = await tab.request('session.create', {
    projectId,
    prompt: 'Lead the queue',
    requestId: crypto.randomUUID(),
  });
  const list = await sessionsOf(tab).until((l) =>
    l.some((s) => s.parent === parent),
  );
  await tab.request('session.submit', {
    id: list.find((s) => s.parent === parent)!.id,
    prompt: 'And a cooler one',
    requestId: crypto.randomUUID(),
  });
  const chat = tab.watch('conversation', { id: parent });
  first.resolve();
  await chat.until((c) => shows(c, 'It is red'));
  // The user's prompt goes with the answer it got, not the one before.
  expect(shows(chat.value, 'And a cooler one')).toBe(false);
  second.resolve();
  await chat.until(
    (c) => shows(c, 'And a cooler one') && shows(c, 'It is blue'),
  );
});

test('a parent hears the reply of a child session with a form still open, and that one was stopped', async () => {
  const tab = await bica.connect();
  const { projectId } = await bica.project(tab, 'form-child');
  script = {
    Overseer: [
      fauxAssistantMessage(
        fauxToolCall('session_start', {
          prompt: 'Formwork: build the page',
          summary: 'Start a child session',
        }),
        { stopReason: 'toolUse' },
      ),
      'Child started',
    ],
    Formwork: [
      fauxAssistantMessage(
        fauxToolCall('ask', {
          questions: [{ question: 'Which colour?', type: 'text' }],
          summary: 'Ask',
        }),
        { stopReason: 'toolUse' },
      ),
      'The page works, in grey for now',
      (_context: Context, signal: AbortSignal) =>
        new Promise((resolve) =>
          signal.addEventListener('abort', () =>
            resolve(fauxAssistantMessage('Too late')),
          ),
        ),
    ],
  };
  const { id: parent } = await tab.request('session.create', {
    projectId,
    prompt: 'Overseer of the page',
    requestId: crypto.randomUUID(),
  });
  const chat = tab.watch('conversation', { id: parent });
  await chat.until(
    (c) => shows(c, 'Which colour?') && shows(c, 'in grey for now'),
  );

  const list = await sessionsOf(tab).until((l) =>
    l.some((s) => s.parent === parent && s.status === 'waiting'),
  );
  const child = list.find((s) => s.parent === parent)!.id;
  await tab.request('request.dismiss', {
    session: child,
    call: Object.keys(
      (await tab
        .watch('conversation', { id: child })
        .until((c) => c?.docs['bica.forms']))!.docs['bica.forms']!.forms,
    )[0]!,
  });
  await sessionsOf(tab).until((l) =>
    l.some((s) => s.id === child && s.status === 'running'),
  );
  await tab.request('session.stop', { id: child });
  await chat.until((c) => shows(c, 'was stopped before it finished'));
});

test('archiving a parent detaches the child sessions it leaves open', async () => {
  const tab = await bica.connect();
  const { projectId } = await bica.project(tab, 'archive-parent');
  script = {
    Boss: [
      fauxAssistantMessage(
        fauxToolCall('session_start', {
          prompt: 'Helper: count to three',
          summary: 'Start a child session',
        }),
        { stopReason: 'toolUse' },
      ),
      'Helper started',
    ],
  };
  const { id: parent } = await tab.request('session.create', {
    projectId,
    prompt: 'Boss the counting',
    requestId: crypto.randomUUID(),
  });
  const list = await sessionsOf(tab).until((l) =>
    l.some((s) => s.parent === parent),
  );
  const child = list.find((s) => s.parent === parent)!.id;
  await settled(tab, child, parent);
  await tab.request('session.archive', { id: parent, archived: true });
  const after = await sessionsOf(tab).until((l) =>
    l.some((s) => s.id === child && s.parent === null),
  );
  expect(after.find((s) => s.id === child)!.archivedAt).toBeNull();
});

test('a codemode script starts child sessions and reads them', async () => {
  const tab = await bica.connect();
  const { projectId } = await bica.project(tab, 'scripted');
  script = {
    Fanout: [
      fauxAssistantMessage(
        fauxToolCall('codemode', {
          summary: 'Start two child sessions',
          code: `const ids = await Promise.all(['Scripted one', 'Scripted two'].map((prompt) => tools.session_start({ prompt })));
return await tools.list({});`,
        }),
        { stopReason: 'toolUse' },
      ),
      'Both started',
    ],
  };
  const { id: parent } = await tab.request('session.create', {
    projectId,
    prompt: 'Fanout the work',
    requestId: crypto.randomUUID(),
  });
  await settled(tab, parent);
  const list = await sessionsOf(tab).until(
    (l) => l.filter((s) => s.parent === parent).length === 2,
  );
  expect(list.filter((s) => s.parent === parent)).toHaveLength(2);
  await tab
    .watch('conversation', { id: parent })
    .until((c) => shows(c, 'Both started'));
});

test('archiving a running child session waits for its turn, and what is queued behind it, to end', async () => {
  const tab = await bica.connect();
  const { projectId } = await bica.project(tab, 'archive-running');
  const { promise: released, resolve: release } = Promise.withResolvers();
  script = {
    Boss: [
      fauxAssistantMessage(
        fauxToolCall('session_start', {
          prompt: 'Heldwork: take your time',
          summary: 'Start a child session',
        }),
        { stopReason: 'toolUse' },
      ),
      (context: Context) => {
        const started = JSON.stringify(context.messages.at(-1));
        return fauxAssistantMessage(
          fauxToolCall('session_archive', {
            id: started.match(/Started session (\d+)/)![1]!,
            summary: 'Archive the child session',
          }),
          { stopReason: 'toolUse' },
        );
      },
      'Archive asked',
    ],
    Heldwork: [
      async () => {
        await released;
        return fauxAssistantMessage('Work done');
      },
      'Extra work done',
    ],
  };
  const { id: parent } = await tab.request('session.create', {
    projectId,
    prompt: 'Boss the child around',
    requestId: crypto.randomUUID(),
  });
  await tab
    .watch('conversation', { id: parent })
    .until((c) => shows(c, 'Archive asked'));
  const list = await sessionsOf(tab).until((l) =>
    l.some((s) => s.parent === parent),
  );
  const child = list.find((s) => s.parent === parent)!;
  expect(child.archivedAt).toBeNull();
  await tab.request('session.submit', {
    id: child.id,
    prompt: 'One more thing',
    requestId: crypto.randomUUID(),
  });
  release(undefined);
  await tab
    .watch('conversation', { id: parent })
    .until((c) => shows(c, 'Work done') && shows(c, 'Extra work done'));
  await sessionsOf(tab).until((l) =>
    l.some((s) => s.parent === parent && s.archivedAt),
  );
});

test('a session archives itself once its turn ends, only when the user asked', async () => {
  const tab = await bica.connect();
  const { projectId } = await bica.project(tab, 'self-archive');
  let self = '';
  const archiveSelf = (userAsked: boolean) => () =>
    fauxAssistantMessage(
      fauxToolCall('session_archive', {
        id: self,
        summary: 'Archive this session',
        ...(userAsked && { user_asked: true }),
      }),
      { stopReason: 'toolUse' },
    );
  script = {
    Tidy: [
      'Ready',
      archiveSelf(false),
      'Not archived',
      archiveSelf(true),
      'All done, archiving',
    ],
  };
  ({ id: self } = await tab.request('session.create', {
    projectId,
    prompt: 'Tidy up',
    requestId: crypto.randomUUID(),
  }));
  await settled(tab, self);
  await tab.request('session.submit', {
    id: self,
    prompt: 'Archive yourself',
    requestId: crypto.randomUUID(),
  });
  await tab
    .watch('conversation', { id: self })
    .until((c) => shows(c, 'Not archived'));
  await settled(tab, self);
  expect(
    (await sessionsOf(tab).until(() => true)).find((s) => s.id === self)!
      .archivedAt,
  ).toBeNull();
  await tab.request('session.submit', {
    id: self,
    prompt: 'You may archive yourself',
    requestId: crypto.randomUUID(),
  });
  await sessionsOf(tab).until((l) =>
    l.some((s) => s.id === self && s.archivedAt),
  );
  await tab
    .watch('conversation', { id: self })
    .until((c) => shows(c, 'All done, archiving'));
});

test('a bot hears each turn of a session it watches, until the user stops the watch, and nothing of the sessions it has no tie to', async () => {
  const tab = await bica.connect();
  const { projectId } = await bica.project(tab, 'watched');
  const workspace = join(bica.root, 'repos');
  await mkdir(workspace, { recursive: true });
  const id = await tab.request('bot.create', {
    name: 'Ada',
    color: 'teal',
    workspace,
  });
  script = {
    Solowork: ['Files listed', 'Watched answer', 'Unwatched answer'],
    Loner: [
      fauxAssistantMessage(
        fauxToolCall('ask', {
          questions: [
            {
              question: 'Tabs or spaces?',
              options: [{ label: 'Tabs' }, { label: 'Spaces' }],
            },
          ],
          summary: 'Ask the user',
        }),
        { stopReason: 'toolUse' },
      ),
    ],
  };
  const { id: watched } = await tab.request('session.create', {
    projectId,
    prompt: 'Solowork: list the files',
    requestId: crypto.randomUUID(),
  });
  script['Watch it'] = [
    fauxAssistantMessage(
      fauxToolCall('session_watch', {
        id: watched,
        watch: true,
        summary: 'Watch it',
      }),
      { stopReason: 'toolUse' },
    ),
    'Watching',
  ];
  await settled(tab, watched);
  const bot = await tab.request('bot.open', { id });
  await tab.request('session.submit', {
    id: bot,
    prompt: 'Watch it for me',
    requestId: crypto.randomUUID(),
  });
  await sessionsOf(tab).until((l) =>
    l.some((s) => s.id === watched && s.watchedBy.includes(bot)),
  );
  await settled(tab, bot);

  const botChat = tab.watch('conversation', { id: bot });
  await tab.request('session.submit', {
    id: watched,
    prompt: 'Again',
    requestId: crypto.randomUUID(),
  });
  await botChat.until((c) => shows(c, 'Watched answer'));

  await settled(tab, watched, bot);
  await tab.request('session.unwatch', { id: watched });
  await botChat.until((c) => shows(c, 'stopped your watch'));
  await settled(tab, bot);
  const { id: loner } = await tab.request('session.create', {
    projectId,
    prompt: 'Loner: pick an indent',
    requestId: crypto.randomUUID(),
  });
  await sessionsOf(tab).until((l) =>
    l.some((s) => s.id === loner && s.status === 'waiting'),
  );
  await tab.request('session.submit', {
    id: watched,
    prompt: 'Once more',
    requestId: crypto.randomUUID(),
  });
  await tab
    .watch('conversation', { id: watched })
    .until((c) => shows(c, 'Unwatched answer'));
  await settled(tab, watched, bot);
  expect(shows(botChat.value, 'Unwatched answer')).toBe(false);
  expect(shows(botChat.value, 'Tabs or spaces?')).toBe(false);
});

test('any session can watch another, and an archived watcher leaves its watchedBy', async () => {
  const tab = await bica.connect();
  const { projectId } = await bica.project(tab, 'watchers');
  script = { Quietwork: ['Done quietly'] };
  const { id: watched } = await tab.request('session.create', {
    projectId,
    prompt: 'Quietwork: tidy up',
    requestId: crypto.randomUUID(),
  });
  await settled(tab, watched);
  script['Keep an eye'] = [
    fauxAssistantMessage(
      fauxToolCall('session_watch', {
        id: watched,
        watch: true,
        summary: 'Watch it',
      }),
      { stopReason: 'toolUse' },
    ),
    'Watching',
  ];
  const { id: watcher } = await tab.request('session.create', {
    projectId,
    prompt: 'Keep an eye on the tidy up',
    requestId: crypto.randomUUID(),
  });
  await sessionsOf(tab).until((l) =>
    l.some((s) => s.id === watched && s.watchedBy.includes(watcher)),
  );
  await settled(tab, watcher);

  await tab.request('session.archive', { id: watcher, archived: true });
  await sessionsOf(tab).until((l) =>
    l.some((s) => s.id === watched && !s.watchedBy.includes(watcher)),
  );
});
