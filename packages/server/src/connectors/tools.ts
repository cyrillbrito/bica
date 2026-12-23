import type { Context } from '@earendil-works/chord/context';
import { arr, obj, oneOf, opt, str, unsafe } from '@earendil-works/pi-schema';
import {
  defineExtension,
  defineTool,
  section,
  type PromptInput,
  type ToolExecutionApi,
} from '@earendil-works/pi-durable';

import { SessionDoc, copiesOf } from '../sessions/session-doc';
import { hold, outcome, type Described } from './approvals';
import { executeMeta } from './composio';

/*
 * Composio's meta tools (docs/connectors.md). Search, schemas, and
 * connections are reads, so they're script-only and their schemas stay out
 * of the prompt. The tool that runs app tools is also listed, so every write
 * the user approves is its own approval card in the transcript.
 */

const ANY = unsafe<unknown>({});

/** Runs a meta tool; a call Composio holds for approval ends the run. */
async function run(
  slug: string,
  args: object,
  api: ToolExecutionApi,
  context: Context,
  described: Described[] = [],
) {
  const result = await executeMeta(slug, args, context.abortSignal);
  if (result.result_type === 'input_required')
    return hold(slug, args, result.input_requests, api, context, described);
  // Composio's results carry a workflow id it asks to be passed back. It only
  // groups calls in Composio's logs, so it's dropped rather than asked for.
  const { session: _session, ...data } = (outcome(result) ?? {}) as Record<
    string,
    unknown
  >;
  return {
    output: [{ type: 'text' as const, text: JSON.stringify(data) }],
    structuredOutput: data as never,
  };
}

const search = defineTool({
  name: 'composio_search_tools',
  description:
    "Finds Composio tools for tasks in the user's apps: each query returns tools with their input schemas (or a schemaRef), a recommended plan, known pitfalls, and whether the app is connected. Call it first for every new task.",
  parameters: obj({
    queries: arr(
      obj({
        use_case: str({
          description:
            'One action in plain English, with the app named: "fetch unread Gmail emails". No personal details here.',
        }),
        // Composio wants a string, but models often pass an object.
        known_fields: opt(
          unsafe<string | Record<string, unknown>>({
            description:
              'Known inputs as "key:value, key:value": names, ids, emails',
            type: ['string', 'object'],
          }),
        ),
      }),
      { minItems: 1 },
    ),
    search_strategy: opt(
      oneOf(['auto', 'tool_search'], {
        description:
          'tool_search skips cached plans, when the plan or a tool is missing',
      }),
    ),
  }),
  structuredOutputSchema: ANY,
  callers: ['tools'],
  deferred: true,
  replay: 'safe',
  execute: (args, api, context) =>
    run(
      'COMPOSIO_SEARCH_TOOLS',
      {
        ...args,
        queries: args.queries.map((q) => ({
          ...q,
          known_fields:
            q.known_fields && typeof q.known_fields === 'object'
              ? Object.entries(q.known_fields)
                  .map(([k, v]) => `${k}:${String(v)}`)
                  .join(', ')
              : q.known_fields,
        })),
      },
      api,
      context,
    ),
});

const schemas = defineTool({
  name: 'composio_get_tool_schemas',
  description:
    'Full input schemas of Composio tools by slug, for tools composio_search_tools returned with a schemaRef. Only slugs search returned.',
  parameters: obj({
    tool_slugs: arr(str(), { minItems: 1 }),
  }),
  structuredOutputSchema: ANY,
  callers: ['tools'],
  deferred: true,
  replay: 'safe',
  execute: (args, api, context) =>
    run('COMPOSIO_GET_TOOL_SCHEMAS', args, api, context),
});

const execute = defineTool({
  name: 'composio_multi_execute_tool',
  description:
    "Runs up to 50 independent Composio tools in the user's connected apps, with slugs and arguments as composio_search_tools returned them. Returns results[], each a response or an error. Calls that create, update, or delete end your turn and wait for the user's approval on a card; a denied one is final.",
  parameters: obj(
    {
      tools: arr(
        obj({
          tool_slug: str({
            description: 'A slug composio_search_tools returned',
          }),
          arguments: unsafe<Record<string, unknown>>({
            type: 'object',
            additionalProperties: true,
          }),
          account: opt(
            str({
              description:
                'Which account, by an id from the accounts composio_search_tools lists: required when the app has several',
            }),
          ),
          // Bica's own field: it leads the approval card and never reaches Composio.
          description: opt(
            str({
              description:
                'Required to create, update, or delete: what the user approves on the card, in plain words with names instead of ids, such as "Trash 3 emails from Azure, such as \'Upgrade by Dec 2\'".',
            }),
          ),
        }),
        { minItems: 1, maxItems: 50 },
      ),
    },
    // Takes the summary every listed tool gets (tools/summary.ts).
    { open: true },
  ),
  structuredOutputSchema: ANY,
  // Listed so a write the user approves is its own row; scripts use it for
  // reads, to keep only the fields they need.
  callers: ['model', 'tools'],
  execute: (args, api, context) =>
    run(
      'COMPOSIO_MULTI_EXECUTE_TOOL',
      {
        ...args,
        tools: args.tools.map(({ description: _description, ...call }) => call),
        sync_response_to_workbench: false,
      },
      api,
      context,
      args.tools,
    ),
});

// Composio's tool can also rename and remove accounts. Removing would skip
// approvals, since this tool is script-only, so Settings keeps both.
const connections = defineTool({
  name: 'composio_manage_connections',
  description:
    "The user's connections to apps by toolkit slug, as composio_search_tools names them. list (the default) shows each app's accounts. add returns a sign-in link (redirect_url) for a new account, every time it's called: only for an app the user wants connected or connected again. Put the link in your reply as a Markdown link, and list again once the user says they signed in.",
  parameters: obj({
    toolkits: arr(str(), { minItems: 1 }),
    action: opt(oneOf(['list', 'add'])),
  }),
  structuredOutputSchema: ANY,
  callers: ['tools'],
  deferred: true,
  execute: ({ toolkits, action = 'list' }, api, context) =>
    run(
      'COMPOSIO_MANAGE_CONNECTIONS',
      { toolkits: toolkits.map((name) => ({ name, action })) },
      api,
      context,
    ),
});

const GUIDE = `Reach them through Composio, from codemode scripts. Each call resolves to Composio's data as an object:
- \`tools.composio_search_tools({ queries: [{ use_case, known_fields? }] })\` first, for every new task: the tools with their schemas, a plan, pitfalls, and each app's connected accounts.
- \`tools.composio_get_tool_schemas({ tool_slugs })\` when a tool came with a \`schemaRef\` instead of its schema.
- \`tools.composio_multi_execute_tool({ tools: [{ tool_slug, arguments, account? }] })\` to read. To create, update, or delete, call it as a tool instead, so the user approves each change on a card. Don't ask for that in your text too, and don't retry a denied call another way.
- \`tools.composio_manage_connections({ toolkits, action? })\` for an app the task needs that isn't connected, or whose sign-in expired (an auth error): \`add\` makes a sign-in link, which goes in your reply as a Markdown link.

Rules:
- Use only slugs and argument names that search returned, and return only the fields you need: results are large.
- When an app has several accounts, every call needs one's id as \`account\`: the one the user named, or ask. To cover all, call once per account.
- Some apps have two toolkits, such as \`notion\` and \`notion_mcp\`. Use the connected one.
- A failure names a Composio log id: give it to the user.
- Prefer trash, archive, and drafts. Delete for good only when the user asked for that, and send only when they said what and to whom: "handle my inbox" is no permission to reply.`;

/**
 * The section names the apps connected when the session started or last
 * compacted: a copy (agents/extensions.ts), so a new connection doesn't break
 * the prompt cache. Without a key, nothing.
 */
const connectorsSection = section(
  'connectors',
  async (input: PromptInput, context: Context) => {
    const meta = await input.read.snapshot(
      SessionDoc,
      input.conversationId,
      context,
    );
    const { apps } = copiesOf(meta);
    return apps ? `${apps}\n\n${GUIDE}` : undefined;
  },
);

export const Connectors = defineExtension({
  name: 'connectors',
  tools: [search, schemas, execute, connections],
  sections: [connectorsSection],
});
