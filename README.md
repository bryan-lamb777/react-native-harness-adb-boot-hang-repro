# react-native-harness: hung `adb shell` stalls `waitForBoot`

Reproduces a hang in `@react-native-harness/platform-android` 1.6.0's `waitForBoot`, without an emulator.

`waitForBoot` polls `adb shell getprop sys.boot_completed` until the emulator reports it has booted, checking its abort signal between polls. The `adb` calls have no timeout and don't receive the signal, so if one hangs, the loop never polls again and never sees the abort.

`fake-android-sdk/platform-tools/adb` stands in for `adb`. It reports one emulator, hangs on the first `getprop sys.boot_completed`, and reports the emulator as booted on every later one. `repro.mjs` calls `waitForBoot` with a signal that aborts after 30s, standing in for `platformReadyTimeout`.

## Run

Needs Node 20+ and pnpm 10+ on macOS or Linux.

```sh
pnpm install
pnpm repro
```

The hung `sleep` is left running after the script exits. Stop it with `pkill -f 'sleep 3600'`.

## Result

```
[0.0s] waiting for emulator "test-avd" to boot
[30.0s] signal aborted
[45.0s] FAIL: waitForBoot is still pending 15s after the signal aborted.
adb calls made:
  adb devices
  adb -s emulator-5554 emu avd name
  adb -s emulator-5554 shell getprop sys.boot_completed
Every getprop after the first would report the emulator as booted, but the loop never polls again.
```

Expected: `waitForBoot` gives up on the hung call, polls again and resolves with `emulator-5554`, or at least rejects once the signal aborts.

## Workaround

`patches/` holds a patch to `dist/adb.js` that gives up on each boot check after 10s and polls again. To try it, uncomment `patchedDependencies` in `pnpm-workspace.yaml` and run `pnpm install` again. The repro then passes:

```
[0.0s] waiting for emulator "test-avd" to boot
[11.1s] PASS: emulator-5554 booted
```
