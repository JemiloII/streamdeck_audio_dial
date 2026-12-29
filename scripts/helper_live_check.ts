import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { AudioHelper } from '../src/plugin/audio_helper.ts';
import type { OutputDevice } from '../src/shared/audio_types.ts';

const EVENT_WAIT_MS = 3000;
const POLL_STEP_MS = 50;
const VOLUME_DELTA = 3;
const helperPath = fileURLToPath(new URL('../com.shibiko.audiodial.sdPlugin/bin/audio_helper.exe', import.meta.url));
const logger = {
  info: (message: string) => console.log(message),
  warn: (message: string) => console.warn(`warn: ${message}`),
};
const helper = new AudioHelper(helperPath, logger);
const seenEvents: (OutputDevice | null)[] = [];
let failures = 0;

function check(label: string, passed: boolean): void {
  failures += passed ? 0 : 1;
  console.log(`${passed ? 'PASS' : 'FAIL'} ${label}`);
}

async function waitForEvent(deviceId: string): Promise<boolean> {
  const deadline = Date.now() + EVENT_WAIT_MS;

  while (Date.now() < deadline) {
    if (seenEvents.some((device) => device?.id === deviceId)) {
      return true;
    }

    await sleep(POLL_STEP_MS);
  }

  return false;
}

async function checkSwitching(original: OutputDevice): Promise<void> {
  const devices = (await helper.list()) ?? [];
  const other = devices.find((device) => device.id !== original.id);
  check(`list returned ${devices.length} devices`, devices.length > 0);

  if (!other) {
    console.log('only one playback device, skipping the switch check');

    return;
  }

  const switched = await helper.setDefault(other.id);
  check(`setDefault moved output to "${other.name}"`, switched?.id === other.id);
  check('defaultChanged event arrived', await waitForEvent(other.id));

  const restored = await helper.setDefault(original.id);
  check(`setDefault moved output back to "${original.name}"`, restored?.id === original.id);
  check('missing device is refused', (await helper.setDefault('{0.0.0.00000000}.{missing}')) === null);
}

async function checkMute(original: OutputDevice): Promise<void> {
  const flipped = await helper.toggleMute();
  check('toggleMute flipped mute', flipped === !original.muted);

  const back = await helper.toggleMute();
  check('toggleMute restored mute', back === original.muted);
}

async function checkVolume(original: OutputDevice): Promise<void> {
  const delta = original.volume >= VOLUME_DELTA ? -VOLUME_DELTA : VOLUME_DELTA;
  const moved = await helper.adjustVolume(delta);
  check(`adjustVolume moved volume by ${delta}`, moved?.volume === original.volume + delta);

  const back = await helper.adjustVolume(-delta);
  check(`adjustVolume moved volume back to ${original.volume}`, back?.volume === original.volume);
}

async function restore(original: OutputDevice): Promise<void> {
  const now = await helper.current();

  if (now?.id !== original.id) {
    await helper.setDefault(original.id);
  }

  const restored = await helper.current();

  if (restored && restored.volume !== original.volume) {
    await helper.adjustVolume(original.volume - restored.volume);
  }

  const after = await helper.current();

  if (after && after.muted !== original.muted) {
    await helper.toggleMute();
  }

  const final = await helper.current();
  const sameSound = final?.muted === original.muted && final.volume === original.volume;
  check('original device, volume and mute state restored', final?.id === original.id && sameSound);
}

async function main(): Promise<void> {
  helper.onChange((device) => seenEvents.push(device));
  helper.start();
  await sleep(500);
  const original = await helper.current();

  if (!original) {
    console.log('FAIL no default playback device found');
    process.exitCode = 1;

    return;
  }

  console.log(`current output: ${original.name} (muted: ${String(original.muted)})`);

  try {
    await checkSwitching(original);
    await checkMute(original);
    await checkVolume(original);
  } finally {
    await restore(original);
    helper.stop();
  }

  process.exitCode = failures === 0 ? 0 : 1;
}

main().catch((error: unknown) => {
  console.error(error);
  helper.stop();
  process.exitCode = 1;
});
