import {
  fauxAssistantMessage,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux';
import { startBica } from '../../testing/bica';

const [root, mode] = process.argv.slice(2);
const bica = await startBica({ root });
if (mode === 'write') {
  bica.reply(
    fauxAssistantMessage(
      fauxToolCall('codemode', {
        code: 'text(await tools.mcp__writes__write({}));',
      }),
      { stopReason: 'toolUse' },
    ),
  );
} else {
  bica.reply(fauxAssistantMessage('Recovered without repeating the write'));
}
console.log(`port ${bica.port}`);
