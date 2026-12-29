import { describe, expect, it } from 'vitest';
import { nextDeviceId } from '../src/plugin/switch_plan.ts';

const settings = { deviceA: 'device-a', deviceB: 'device-b' };

describe('nextDeviceId', () => {
  it('flips between the two devices', () => {
    expect(nextDeviceId(settings, 'device-a')).toBe('device-b');
    expect(nextDeviceId(settings, 'device-b')).toBe('device-a');
  });

  it('goes to device A from any other device', () => {
    expect(nextDeviceId(settings, 'other')).toBe('device-a');
    expect(nextDeviceId(settings, null)).toBe('device-a');
  });

  it('has no target until both devices are picked', () => {
    expect(nextDeviceId({ deviceB: 'device-b' }, null)).toBeNull();
    expect(nextDeviceId({ deviceA: 'device-a', deviceB: '' }, 'device-a')).toBeNull();
  });
});
