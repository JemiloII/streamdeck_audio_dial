import type { OutputSwitchSettings } from '../shared/audio_types.ts';

export function nextDeviceId({ deviceA, deviceB }: OutputSwitchSettings, currentId: string | null): string | null {
  if (!deviceA || !deviceB) {
    return null;
  }

  return currentId === deviceA ? deviceB : deviceA;
}
