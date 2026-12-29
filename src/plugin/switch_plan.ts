import type { OutputSwitchSettings } from '../shared/audio_types.ts';

export type SwitchPlan =
  | { kind: 'idle' }
  | { kind: 'unset' }
  | { kind: 'already'; deviceId: string }
  | { kind: 'switch'; deviceId: string };

export function planSwitch(ticks: number, settings: OutputSwitchSettings, currentId: string | null): SwitchPlan {
  if (ticks === 0 || !Number.isFinite(ticks)) {
    return { kind: 'idle' };
  }

  const target = ticks > 0 ? settings.deviceA : settings.deviceB;

  if (!target) {
    return { kind: 'unset' };
  }

  if (target === currentId) {
    return { kind: 'already', deviceId: target };
  }

  return { kind: 'switch', deviceId: target };
}
