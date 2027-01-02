import { AgentDoc, type ConversationId } from '@earendil-works/pi-durable';

import type { AgentId } from '@bica/shared/agents';
import type {
  ModelChoice,
  PromptImage,
  ThinkingLevel,
} from '@bica/shared/protocol';
import { isOwnProject } from '@bica/shared/projects';
import { context, getHarness } from './harness';
import { agentChoice } from './agents/choice';
import { getAgent, selection } from './agents/registry';
import {
  CHATS_ID,
  createChatFolder,
  getProject,
  listProjects,
} from './projects/projects';
import { getBot } from './bots/store';
import { archiveWithWorktree, createWorktree } from './projects/worktrees';
import { checkChoice, pinnedAccount } from './models/registry';
import { fastModelId } from './models/fast-model';
import { track } from './telemetry/telemetry';
import {
  VOICE_TITLE,
  nameSession,
  promptTitle,
  retitle,
} from './sessions/names';
import { send, usableChoice } from './sessions/prompts';
import type { SessionMeta } from './sessions/session-doc';
import { SessionDoc, agentIdOf, sessionMeta } from './sessions/store';

export interface NewSession {
  projectId: string;
  // A workspace of the project; absent: its main folder.
  cwd?: string;
  prompt: string;
  images?: PromptImage[];
  requestId: string;
  // Absent: the agent's default.
  choice?: ModelChoice;
  startedBy?: string;
  // Starts in a new worktree named after the session (a new folder, for a
  // chat); `cwd` is ignored.
  worktree?: boolean;
  agent?: AgentId;
  // Started by a session that doesn't take charge of it: no parent.
  detached?: boolean;
  // The schedule whose run it is (docs/schedules.md).
  schedule?: string;
}

/** A session with nothing sent yet, running as `agentId` in `cwd`. */
export async function startEmpty(
  agentId: AgentId,
  choice: ModelChoice,
  cwd: string,
  fields: Omit<SessionMeta, 'createdAt' | 'seenEntry' | 'profile'>,
) {
  const extensions = selection(getAgent(agentId));
  return (await getHarness()).createConversation(
    {
      ownership: { kind: 'ownerless' },
      agent: { ...choice, cwd, ...(extensions && { extensions }) },
      init: async (tx, id) => {
        Object.assign(await tx.doc(SessionDoc, id), {
          ...fields,
          createdAt: Date.now(),
          seenEntry: 0,
          profile: agentId,
        });
      },
    },
    context,
  );
}

export async function createSession({
  projectId,
  cwd,
  prompt,
  images = [],
  requestId,
  choice,
  startedBy,
  worktree,
  agent: agentId = 'coding',
  detached,
  schedule,
}: NewSession) {
  const agent = getAgent(agentId);
  // Settled first: a prompt no model can take leaves no session or folder.
  const picked = choice ? await checkChoice(choice) : await agentChoice(agent);
  const model = prompt || images.length ? await usableChoice(picked) : picked;
  // A chat gets a fresh folder; its name needn't wait for the fast model.
  if (worktree && projectId === CHATS_ID) {
    cwd = await createChatFolder(promptTitle(prompt) || 'chat');
    worktree = false;
  }
  const project = await getProject(projectId);
  if (worktree && project.bot)
    throw new Error(
      "A bot's workspace has no worktrees: pass a project folder from your projects list",
    );
  // The branch needs a name now, so the title is waited for here.
  const named = worktree ? await nameSession(prompt) : '';
  let warning: string | undefined;
  if (worktree)
    ({ path: cwd, warning } = await createWorktree(
      projectId,
      named || promptTitle(prompt),
    ));
  else if (cwd && !project.workspaces.some((w) => w.path === cwd))
    throw new Error(`${cwd} is not a workspace of ${project.name}`);
  const account = choice && pinnedAccount(choice);
  let conversation: Awaited<ReturnType<typeof startEmpty>> | undefined;
  try {
    conversation = await startEmpty(agentId, model, cwd ?? project.path, {
      // With a fast model the title stays empty until its name arrives, so
      // the row never shows a stand-in that then switches.
      title:
        named ||
        (prompt && fastModelId() && !worktree
          ? ''
          : promptTitle(prompt) || (images.length ? 'Image' : VOICE_TITLE)),
      projectId,
      parent: (!detached && startedBy) || null,
      ...(startedBy && { startedBy }),
      ...(schedule && { schedule }),
      ...(account && { account }),
    });
    track('session_create', {
      agent: agentId,
      origin: schedule ? 'schedule' : startedBy ? 'session' : 'user',
      is_worktree: !!worktree,
    });
    // Nothing to send: started for a voice call, whose first handoff names it.
    if (prompt || images.length)
      await send(String(conversation.id), {
        from: startedBy ? { session: startedBy } : 'user',
        text: prompt,
        images,
        requestId,
      });
  } catch (e) {
    // Retrying would leave one more each time. The worktree stays if it has
    // work in it or another session has opened there.
    if (conversation)
      await archiveWithWorktree(String(conversation.id), !!worktree).then(
        (done) => done && console.warn('A session failed to start.', done),
        (e) => console.warn('Cleaning up a failed start failed:', e),
      );
    throw e;
  }
  // Not awaited: the session opens now and the title swaps in when ready.
  if (prompt && !worktree) void retitle(conversation.id, prompt);
  return { id: String(conversation.id), warning };
}

/**
 * A session started by another session's agent, or by a schedule it set: a
 * normal, ownerless coding session in the parent's folder, another workspace
 * of any project, or a new worktree of that project; from a bot's session, in
 * the bot's workspace by default. It takes the parent's model, except from a
 * bot, whose model is picked for talking and routing, not for the work.
 * `effort` overrides the effort; a level the model lacks is clamped.
 */
export async function spawnSession(
  parent: ConversationId,
  prompt: string,
  requestId: string,
  folder?: string,
  worktree?: boolean,
  detached?: boolean,
  effort?: ThinkingLevel,
  schedule?: string,
) {
  const harness = await getHarness();
  const [meta, parentAgent] = await Promise.all([
    sessionMeta(parent),
    harness.snapshot(AgentDoc, parent, context),
  ]);
  const bot = getBot(meta?.bot);
  let projectId = bot?.id ?? meta?.projectId;
  let cwd = bot?.workspace ?? parentAgent?.cwd;
  if (folder) {
    const path = folder.replace(/\/+$/, '');
    const owners = (await listProjects()).filter((p) =>
      p.workspaces.some((w) => w.path === path),
    );
    // Two bots may share a workspace, and a project may sit in it too.
    const owner =
      owners.find(isOwnProject) ??
      owners.find((p) => p.id === projectId) ??
      owners[0];
    if (!owner)
      throw new Error(`${path} is not a folder or worktree of any project`);
    projectId = owner.id;
    cwd = path;
  }
  if (!projectId || !cwd)
    throw new Error('Pass `folder`: a project folder or worktree');
  let choice: ModelChoice | undefined =
    agentIdOf(meta) !== 'bot' && parentAgent?.model && parentAgent.thinkingLevel
      ? { model: parentAgent.model, thinkingLevel: parentAgent.thinkingLevel }
      : undefined;
  if (effort) {
    const base = choice ?? (await agentChoice(getAgent('coding')));
    choice = await checkChoice({ ...base, thinkingLevel: effort });
  }
  return createSession({
    projectId,
    cwd,
    prompt,
    requestId,
    choice,
    startedBy: String(parent),
    worktree,
    detached,
    schedule,
  });
}
