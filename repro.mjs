import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
process.env.ANDROID_HOME = path.join(here, 'fake-android-sdk');
process.env.FAKE_ADB_LOG = path.join(
  mkdtempSync(path.join(tmpdir(), 'fake-adb-')),
  'calls.log',
);

// waitForBoot isn't exported from the package entry point, so import it from dist.
const { waitForBoot } = await import(
  './node_modules/@react-native-harness/platform-android/dist/adb.js'
);

// Stands in for platformReadyTimeout, shortened from the 300s default.
const READY_TIMEOUT_MS = 30_000;
// How long to keep waiting after the signal aborts before calling it a hang.
const GRACE_MS = 15_000;

const start = Date.now();
const elapsed = () => `${((Date.now() - start) / 1000).toFixed(1)}s`;
const signal = AbortSignal.timeout(READY_TIMEOUT_MS);
signal.addEventListener('abort', () =>
  console.log(`[${elapsed()}] signal aborted`),
);

const adbCalls = () =>
  readFileSync(process.env.FAKE_ADB_LOG, 'utf8').trimEnd().split('\n');

const hung = setTimeout(() => {
  console.log(
    `[${elapsed()}] FAIL: waitForBoot is still pending ${GRACE_MS / 1000}s after the signal aborted.`,
  );
  console.log('adb calls made:');
  for (const call of adbCalls()) console.log(`  ${call}`);
  console.log(
    'Every getprop after the first would report the emulator as booted, but the loop never polls again.',
  );
  process.exit(1);
}, READY_TIMEOUT_MS + GRACE_MS);

console.log(`[${elapsed()}] waiting for emulator "test-avd" to boot`);
try {
  const adbId = await waitForBoot('test-avd', signal);
  console.log(`[${elapsed()}] PASS: ${adbId} booted`);
} catch (error) {
  console.log(`[${elapsed()}] waitForBoot rejected: ${error}`);
} finally {
  clearTimeout(hung);
}
console.log('adb calls made:');
for (const call of adbCalls()) console.log(`  ${call}`);
process.exit(0);
