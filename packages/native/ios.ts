// Builds the iPhone app and installs it on a connected phone. `tauri ios dev`
// loads the picker from the Mac over Wi-Fi, which needs Local Network access and
// fails away from that network; a debug build carries the picker inside.
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const team = process.env.APPLE_DEVELOPMENT_TEAM;
if (!team)
  throw new Error(
    'Set APPLE_DEVELOPMENT_TEAM to your team ID (the OU of your "Apple Development" certificate).',
  );

function run(cmd: string[], cwd = '.') {
  const result = Bun.spawnSync(cmd, {
    cwd,
    stdout: 'pipe',
    stderr: 'pipe',
    env: { ...process.env, CI: 'true' },
  });
  return {
    ok: result.exitCode === 0,
    out: result.stdout.toString() + result.stderr.toString(),
  };
}

function must(cmd: string[], cwd = '.') {
  const { ok, out } = run(cmd, cwd);
  if (!ok) throw new Error(`${cmd.join(' ')} failed:\n${out.slice(-3000)}`);
  return out;
}

async function phone() {
  const file = join(tmpdir(), `bica-devices-${process.pid}.json`);
  must(['xcrun', 'devicectl', 'list', 'devices', '--json-output', file]);
  const { result } = await Bun.file(file).json();
  await rm(file);
  type Device = {
    hardwareProperties?: { udid?: string; platform?: string; reality?: string };
    deviceProperties?: { name?: string };
    connectionProperties?: { pairingState?: string };
  };
  const phones = (result.devices as Device[]).filter(
    (d) =>
      d.hardwareProperties?.platform === 'iOS' &&
      d.hardwareProperties?.reality === 'physical',
  );
  const wanted = process.env.BICA_IOS_DEVICE;
  const found = wanted
    ? phones.find(
        (d) =>
          d.deviceProperties?.name === wanted ||
          d.hardwareProperties?.udid === wanted,
      )
    : phones.find((d) => d.connectionProperties?.pairingState === 'paired');
  if (!found?.hardwareProperties?.udid)
    throw new Error(
      'No paired iPhone. Connect it by cable, unlock it, tap Trust, and turn on Developer Mode.',
    );
  return {
    id: found.hardwareProperties.udid,
    name: found.deviceProperties?.name ?? 'iPhone',
  };
}

const device = await phone();
console.log(`Building for ${device.name}`);

if (!existsSync('src-tauri/gen/apple'))
  must(['bun', 'run', 'tauri', 'ios', 'init']);

const build = [
  'bun',
  'run',
  'tauri',
  'ios',
  'build',
  '--debug',
  '--export-method',
  'debugging',
];
let attempt = run(build);
if (
  !attempt.ok &&
  /isn't registered|No profiles for|no devices/.test(attempt.out)
) {
  // Tauri's build never registers a new phone or app ID with the team; Xcode's own build does, once.
  console.log('Registering the phone and app ID with your team');
  run(
    [
      'xcodebuild',
      '-project',
      'bica-native.xcodeproj',
      '-scheme',
      'bica-native_iOS',
      '-configuration',
      'debug',
      '-destination',
      `id=${device.id}`,
      '-allowProvisioningUpdates',
      '-allowProvisioningDeviceRegistration',
      `DEVELOPMENT_TEAM=${team}`,
      'build',
    ],
    'src-tauri/gen/apple',
  );
  attempt = run(build);
}
if (!attempt.ok)
  throw new Error(`iOS build failed:\n${attempt.out.slice(-3000)}`);

const unpacked = await mkdtemp(join(tmpdir(), 'bica-ipa-'));
must([
  'unzip',
  '-q',
  'src-tauri/gen/apple/build/arm64/Bica.ipa',
  '-d',
  unpacked,
]);
must([
  'xcrun',
  'devicectl',
  'device',
  'install',
  'app',
  '--device',
  device.id,
  join(unpacked, 'Payload/Bica.app'),
]);
await rm(unpacked, { recursive: true });
must([
  'xcrun',
  'devicectl',
  'device',
  'process',
  'launch',
  '--terminate-existing',
  '--device',
  device.id,
  'sh.bica.app',
]);
console.log(`Bica is installed and open on ${device.name}`);
