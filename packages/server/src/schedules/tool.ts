import {
  bool,
  lit,
  num,
  obj,
  opt,
  str,
  union,
} from '@earendil-works/pi-schema';
import { defineTool } from '@earendil-works/pi-durable';

import type { Schedule } from '@bica/shared/protocol';
import { momentWords, timeWords } from '@bica/shared/schedules';
import { createSchedule, deleteSchedule, listSchedules } from './schedules';

function text(value: string) {
  return { output: [{ type: 'text' as const, text: value }] };
}

function describe(s: Schedule, me: string) {
  const where = s.start
    ? 'starts a new session'
    : s.session === me
      ? 'comes back to this session'
      : `comes back to session ${s.session}`;
  const by =
    s.session === me
      ? 'set by you'
      : s.session
        ? `set by session ${s.session}`
        : 'set by the user';
  const next = s.next ? `next ${momentWords(s.next)}` : 'done';
  const prompt = s.prompt.replace(/\s+/g, ' ');
  return `${s.id}: ${timeWords(s.time)}, ${next}, ${where}, ${by}: "${prompt.length > 100 ? `${prompt.slice(0, 100)}…` : prompt}"`;
}

/** The time `at` names, as local time when it has no zone. */
function parseAt(at: string) {
  const ms = new Date(at.trim()).getTime();
  if (Number.isNaN(ms))
    throw new Error(`\`${at}\` isn't a date and time like 2026-05-08T09:00`);
  return ms;
}

export const scheduleTool = defineTool({
  name: 'schedule',
  description: `Save a prompt that fires later, once or on a repeat, when the user asks for a reminder or a routine. It comes back to this session as a note: "remind me Friday to pay X" is the prompt "Remind the user to pay X". For repeated work, such as a morning inbox check, use \`new_session\`: each run is a child session that reports to you, and is archived when it replies "Nothing new". Times are the dev machine's. When the user gives no time of day, pick a sensible one and say it. The \`list\` action shows the current time and every schedule.`,
  parameters: obj(
    {
      action: union([lit('create'), lit('list'), lit('delete')]),
      prompt: opt(
        str({
          description:
            'create: what to do or say when it fires. It must stand alone with new_session',
        }),
      ),
      at: opt(
        str({
          description:
            "create, once: like 2026-05-08T09:00. The `list` action tells today's date",
        }),
      ),
      in_minutes: opt(
        num({ description: 'create, once: this many minutes from now' }),
      ),
      cron: opt(
        str({
          description: 'create, repeat: 5-field cron, like `0 8 * * 1-5`',
        }),
      ),
      new_session: opt(
        bool({
          description: 'create: start a new session each run',
        }),
      ),
      folder: opt(
        str({
          description: 'new_session: where to start. Default: your folder',
        }),
      ),
      worktree: opt(
        bool({
          description: 'new_session: give each run a new worktree',
        }),
      ),
      effort: opt(
        union([lit('low'), lit('medium'), lit('high')], {
          description: 'new_session: how hard each run thinks',
        }),
      ),
      id: opt(str({ description: 'delete: the schedule id' })),
    },
    { open: true },
  ),
  execute: async (args, api) => {
    const me = String(api.conversationId);
    const now = `Now: ${momentWords(Date.now())} (${new Date().toString()}).`;
    if (args.action === 'list') {
      const all = listSchedules();
      return text(
        [now, ...all.map((s) => describe(s, me))].join('\n') +
          (all.length ? '' : '\nNo schedules.'),
      );
    }
    if (args.action === 'delete') {
      if (!args.id) throw new Error('Pass the `id` to delete');
      await deleteSchedule(args.id);
      return text(`Deleted schedule ${args.id}.`);
    }
    const times = [args.at, args.in_minutes, args.cron].filter(
      (t) => t !== undefined,
    );
    if (times.length !== 1)
      throw new Error('Pass exactly one of `at`, `in_minutes`, or `cron`');
    const time: Schedule['time'] = args.cron
      ? { cron: args.cron }
      : {
          at:
            args.in_minutes !== undefined
              ? Date.now() + args.in_minutes * 60_000
              : parseAt(args.at!),
        };
    const s = await createSchedule(
      args.prompt ?? '',
      time,
      me,
      args.new_session
        ? {
            ...(args.folder && { folder: args.folder }),
            ...(args.worktree && { worktree: true }),
            ...(args.effort && { effort: args.effort }),
          }
        : null,
    );
    return text(
      `Scheduled ${describe(s, me)}. ${now} The user sees it on the Schedules page.`,
    );
  },
});
