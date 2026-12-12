import { defineExtension } from '@earendil-works/pi-durable';
import {
  createBashTool,
  createEditTool,
  createReadTool,
  createWriteTool,
} from '@earendil-works/pi-durable/tools';
import { bunImages } from './fit-image';
import { rexBinDir, rexSocket } from '../terminals/rex';
import { rexSessionFor } from '../terminals/terminals';

function read() {
  return createReadTool({ images: bunImages });
}

// `rex` commands an agent runs land in its workspace's Rex session, not in
// the one Bica itself may run in, and the CLI is on PATH even when the Rex
// app didn't put it there (docs/terminals.md).
const bash = createBashTool({
  prepare: async (execution) => {
    const session = await rexSessionFor(execution.cwd);
    if (!session) return;
    execution.env.REX_SERVER = `unix://${encodeURI(rexSocket())}`;
    execution.env.REX_SESSION = session;
    // It wins over REX_SESSION, and names Bica's own terminal, if any.
    execution.env.REX_BLOCK = '';
    const dir = rexBinDir();
    if (dir) execution.env.PATH = `${dir}:${process.env.PATH ?? ''}`;
  },
});

export const CodingTools = defineExtension({
  name: 'coding-tools',
  tools: [read(), createWriteTool(), createEditTool(), bash],
});
