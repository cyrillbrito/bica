import { CodemodeSandbox, loadQuickJSWasm } from '@earendil-works/pi-codemode';
import { createCodemodeExtension } from '@earendil-works/pi-durable/codemode';
import type { Extension, ToolRegistration } from '@earendil-works/pi-durable';
import { mcpNamespaces, prepareMcp } from '../mcp/manager';
import { getHarness } from '../harness';

// Durable's codemode: scripts call the conversation's tools as nested calls
// and survive a restart. Only `ask` sets `callers: ['model']`: it ends the
// run, which a script can't do.
const core = createCodemodeExtension({
  namespaces: mcpNamespaces,
  sandbox: new CodemodeSandbox({
    // A runaway script must not grow to wasm32's 4 GiB inside the server process.
    memoryLimitBytes: 256 * 1024 * 1024,
    // The `bica` binary embeds both, where codemode can't find them itself.
    ...(process.env.BICA_CODEMODE_WASM && {
      wasm: loadQuickJSWasm(process.env.BICA_CODEMODE_WASM),
      workerUrl: process.env.BICA_CODEMODE_WORKER,
    }),
  }),
});

// Keep the stored extension name: old Coding and Bot sessions already select it.
export function codemodeWithMcp(tools: ToolRegistration[] = []): Extension {
  return {
    ...core,
    tools: [
      ...(core.tools ?? []).map((tool) =>
        tool.name !== 'codemode'
          ? tool
          : {
              ...tool,
              execute: async (
                args: never,
                api: Parameters<typeof tool.execute>[1],
                context: Parameters<typeof tool.execute>[2],
              ) => {
                const agent = await api.agent(context);
                if (agent.cwd)
                  await Promise.race([prepareMcp(agent.cwd), Bun.sleep(1000)]);
                const conversation = await (
                  await getHarness()
                ).conversation(api.conversationId, context);
                const fresh = conversation
                  ? await conversation.agent(context)
                  : agent;
                return tool.execute(
                  args,
                  { ...api, agent: async () => fresh },
                  context,
                );
              },
            },
      ),
      ...tools,
    ],
    sections: core.sections?.map((section) => ({
      ...section,
      render: async (input, context) => {
        if (input.agent.cwd) void prepareMcp(input.agent.cwd);
        const text = await section.render(
          {
            ...input,
            agent: {
              ...input.agent,
              callable: input.agent.callable.filter(
                (tool) => !tool.name.startsWith('mcp__'),
              ),
            },
          },
          context,
        );
        const servers = mcpNamespaces
          .filter(
            (server, index) =>
              mcpNamespaces.findIndex((other) => other.name === server.name) ===
              index,
          )
          .map(
            (server) =>
              `- ${server.name}: ${server.description}. Find its tools with searchTools() and describeNamespace().`,
          )
          .join('\n');
        return [
          text,
          servers &&
            `MCP servers (tools not listed):\n${servers}\nMCP tools run without approval cards; Composio approvals do not apply. Scripts receive {content, structuredContent?, isError?}; check isError before treating a result as successful. Servers connect in the background; if a newly enabled server has no tools yet, retry discovery in a later code mode call once. If still empty, check its status in Settings rather than retrying indefinitely; a connected server can also have no tools.`,
        ]
          .filter(Boolean)
          .join('\n\n');
      },
    })),
  };
}

export const Codemode = codemodeWithMcp();
