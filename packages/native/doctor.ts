// Checks what building the apps needs, and says how to fix each gap.
// Each line comes from a problem met while setting the apps up (docs/native.md).
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const ios = process.argv.includes('--ios');

function out(cmd: string[]) {
  try {
    const result = Bun.spawnSync(cmd, { stdout: 'pipe', stderr: 'pipe' });
    return result.exitCode === 0 ? result.stdout.toString().trim() : undefined;
  } catch {
    return undefined;
  }
}

let failed = 0;
function check(name: string, ok: boolean, fix: string) {
  console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : `\n    ${fix}`}`);
  if (!ok) failed++;
}

const rustup = join(homedir(), '.cargo/bin/rustup');
check(
  'Rust through rustup in ~/.cargo',
  existsSync(rustup) && !!out([rustup, 'default']),
  "curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal  (Xcode's build step only finds the default location)",
);
check(
  'the bica binary',
  existsSync('../../dist/bica/bica'),
  'bun run build:bica  (from the repo root)',
);
check(
  'Xcode Command Line Tools',
  !!out(['xcode-select', '-p']),
  'xcode-select --install',
);

if (ios) {
  const targets = out([rustup, 'target', 'list', '--installed']) ?? '';
  check(
    'Rust iOS targets',
    targets.includes('aarch64-apple-ios\n') ||
      targets.endsWith('aarch64-apple-ios'),
    'rustup target add aarch64-apple-ios aarch64-apple-ios-sim',
  );
  check(
    'full Xcode',
    !!out(['xcodebuild', '-version']),
    'Install Xcode from the App Store, open it once, then: sudo xcode-select -s /Applications/Xcode.app/Contents/Developer',
  );
  check('CocoaPods', !!out(['which', 'pod']), 'brew install cocoapods');
  const identities =
    out(['security', 'find-identity', '-v', '-p', 'codesigning']) ?? '';
  check(
    'a valid Apple Development certificate',
    /Apple Development/.test(identities) &&
      !/0 valid identities/.test(identities),
    'Xcode → Settings → Accounts → Manage Certificates → + Apple Development. If it shows but is not valid, add Apple\'s intermediate: curl -fsSLO https://www.apple.com/certificateauthority/AppleWWDRCAG3.cer && security add-certificates AppleWWDRCAG3.cer. If Apple refuses with "PLA Update available", accept the new agreement at developer.apple.com/account.',
  );
  check(
    'APPLE_DEVELOPMENT_TEAM is set',
    !!process.env.APPLE_DEVELOPMENT_TEAM,
    'export APPLE_DEVELOPMENT_TEAM=<team>  (the OU field of the certificate: security find-certificate -c "Apple Development" -p | openssl x509 -noout -subject)',
  );
  const devices = out(['xcrun', 'devicectl', 'list', 'devices']) ?? '';
  check(
    'a paired iPhone',
    /physical/.test(devices) && /connected|available/.test(devices),
    'Connect it by cable, unlock it, tap Trust, and turn on Settings → Privacy & Security → Developer Mode.',
  );
}

console.log(failed ? `\n${failed} to fix.` : '\nReady.');
process.exit(failed ? 1 : 0);
