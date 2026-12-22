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
import { secretEnv } from '../secrets/secrets';

function read() {
  return createReadTool({ images: bunImages });
}

// `rex` commands an agent runs land in its workspace's Rex session, not in
// the one Bica itself may run in, and the CLI is on PATH even when the Rex
// app didn't put it there (docs/terminals.md). Secrets the user saved from a
// form are variables (docs/requests.md).
const bash = createBashTool({
  prepare: async (execution) => {
    Object.assign(execution.env, secretEnv());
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
