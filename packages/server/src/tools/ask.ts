import { arr, bool, obj, oneOf, opt, str } from '@earendil-works/pi-schema';
import { defineExtension, defineTool } from '@earendil-works/pi-durable';

import { ASK, questionsOf, type Question } from '@bica/shared/requests';
import { FormsDoc } from '../sessions/session-doc';

// An environment variable's name, as shells take it.
const VARIABLE = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Asks the user through a form card (docs/requests.md), kept in `FormsDoc`.
 * The agent carries on; with `wait`, the run ends and the next prompt answers
 * it too. Nothing waits in memory, so a form survives restarts and can be
 * answered hours later from another device. The browser draws it from the
 * call's arguments (packages/client/src/sessions/QuestionCard.tsx).
 */
const ask = defineTool({
  name: ASK,
  description: `Ask the user questions on a form card.
Before you build something whose scope or approach is open, settle it here. Otherwise ask only for what you can't find out, such as an API key.
Prefer choices: distinct options with their trade-offs, your recommendation first with " (Recommended)" at the end of its label. They can always write their own answer. When options differ in looks or structure, also show them in your reply. The card may appear apart from it, so each question names what it is about.
Carry on with what doesn't need the answers, which arrive in a later message. A skipped question is yours to decide.
Ask for an API key, token, or password only as a secret: Bica saves it as the environment variable you name, which your bash commands get. Check whether it is set first, and use it only through the variable.`,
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
    await api.commit(async (tx) => {
      const doc = await tx.doc(FormsDoc, api.conversationId);
      doc.forms[api.callId] ??= {
        at: api.now(),
        open: true,
        questions,
        ...(args.wait && { wait: true }),
      };
    }, context);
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
