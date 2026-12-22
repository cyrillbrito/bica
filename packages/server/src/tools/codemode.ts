import { CodemodeSandbox, loadQuickJSWasm } from '@earendil-works/pi-codemode';
import { createCodemodeExtension } from '@earendil-works/pi-durable/codemode';
import type { Extension } from '@earendil-works/pi-durable';

// Durable's codemode: scripts call the conversation's tools as nested calls
// and survive a restart. Only `ask` sets `callers: ['model']`: its card is
// drawn from the model's call, and with `wait` it ends the run, which a
// script can't do.
const core = createCodemodeExtension({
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

/**
 * Code mode with the MCP servers' tools. They share its extension, since old
 * sessions already select it by name.
 */
export function codemodeWith({
  namespaces,
  tools = [],
  hooks = [],
}: Partial<Extension>): Extension {
  return {
    ...core,
    namespaces,
    tools: [...(core.tools ?? []), ...tools],
    hooks: [...(core.hooks ?? []), ...hooks],
  };
}
