import { arr, bool, obj, oneOf, opt, str } from '@earendil-works/pi-schema';
import {
  defineDoc,
  defineExtension,
  defineTool,
} from '@earendil-works/pi-durable';

import {
  questionsOf,
  type PostedForms,
  type Question,
} from '@bica/shared/requests';

/**
 * Asks the user through a form card (docs/requests.md). Posted, the form
 * stays open in `FormsDoc` through runs, notes, and prompts, while the agent
 * carries on; with `wait`, the run ends and the next prompt answers it.
 * Either way nothing waits in memory, so a form survives restarts and can be
 * answered hours later from another device. The browser draws it from the
 * call's arguments (packages/client/src/sessions/QuestionCard.tsx).
 */
export const ASK = 'ask';

export const FormsDoc = defineDoc<PostedForms>({
  kind: 'bica.forms',
  version: 1,
  scope: 'conversation',
  history: 'latest',
  // A fork can't answer its parent's forms.
  fork: 'initial',
  initial: () => ({ forms: {} }),
  checkpointWhen: (_value, _ops, { deltasSinceBase }) => deltasSinceBase >= 32,
});

// An environment variable's name, as shells take it.
const VARIABLE = /^[A-Za-z_][A-Za-z0-9_]*$/;

const ask = defineTool({
  name: ASK,
  description: `Ask the user questions on a form card.
Align with them before you build: unless the task is small and clear, or they already settled it, ask about its scope and approach first. Ask also for what only they have, such as an API key. Don't ask what you can find out yourself.
Make most questions choices. Offer 2 to 4 distinct options, each with a short description of its trade-off, and put your recommendation first with " (Recommended)" at the end of its label. They can always write their own answer instead. Use text only when options can't cover it.
They may see the card apart from your reply, so each question stands on its own: name what it asks about.
By default the form is posted: it stays open until they answer it, also through other messages, and you carry on with what doesn't need it; the answers arrive later in a message. Set wait when you can't go on without them: your turn ends, and their next message answers it.
A secret (an API key, token, or password) never reaches you: Bica saves it, and your bash commands get it as the environment variable you name, such as $STRIPE_API_KEY. Check whether it is set before asking. Put it in a file from bash through the variable, never with its value. Never ask for a secret as text or in your reply.
A skipped question comes back as "(skipped)": decide it yourself.`,
  parameters: obj(
    {
      wait: opt(
        bool({
          description:
            'End your turn and wait for the answers. Default: post the form and carry on',
        }),
      ),
      questions: arr(
        obj({
          question: str({
            description: 'The full question, ending with a question mark',
          }),
          type: opt(
            oneOf(['choice', 'text', 'secret'], {
              description: 'What it takes. Default: choice',
            }),
          ),
          options: opt(
            arr(
              obj({
                label: str({ description: '1 to 5 words' }),
                description: opt(
                  str({ description: 'What choosing it means' }),
                ),
              }),
              { maxItems: 4, description: 'A choice: its 2 to 4 options' },
            ),
          ),
          multiSelect: opt(
            bool({ description: 'A choice: allow picking several options' }),
          ),
          name: opt(
            str({
              description:
                'A secret: the environment variable it is saved as, such as GITHUB_TOKEN',
            }),
          ),
        }),
        { minItems: 1, maxItems: 8 },
      ),
    },
    { open: true },
  ),
  replay: 'safe',
  callers: ['model'],
  async execute(args, api, context) {
    const questions = questionsOf(args.questions);
    const problem = check(questions);
    if (problem)
      return { output: [{ type: 'text', text: problem }], isError: true };
    if (args.wait)
      return {
        output: [
          {
            type: 'text',
            text: 'Shown to the user. Their answer comes in a message from them.',
          },
        ],
        control: { terminate: true },
      };
    await api.commit(async (tx) => {
      const doc = await tx.doc(FormsDoc, api.conversationId);
      doc.forms[api.callId] ??= {
        at: api.now(),
        open: true,
        questions,
      };
    }, context);
    return {
      output: [
        {
          type: 'text',
          text: "Posted to the user. It stays open until they answer it, which may come after other messages; their answers arrive in a message. Carry on with what doesn't need them, or end your turn if nothing is left.",
        },
      ],
    };
  },
});

/** What is wrong with a form the schema can't tell. */
function check(questions: Question[]) {
  const names = new Set<string>();
  for (const q of questions) {
    const type = q.type ?? 'choice';
    if (type === 'choice' && (q.options?.length ?? 0) < 2)
      return `"${q.question}" is a choice, so it needs 2 to 4 options. For an open answer, make it type "text".`;
    if (type === 'secret') {
      if (!q.name || !VARIABLE.test(q.name))
        return `The secret "${q.question}" needs a name, the environment variable it is saved as, such as STRIPE_API_KEY.`;
      if (names.has(q.name)) return `Two secrets are named ${q.name}.`;
      names.add(q.name);
    }
  }
  return undefined;
}

export const AskTool = defineExtension({ name: 'ask', tools: [ask] });
