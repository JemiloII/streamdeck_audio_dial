import { describe, expect, it } from 'vitest';
import { planSwitch } from '../src/plugin/switch_plan.ts';

const settings = { deviceA: 'device-a', deviceB: 'device-b' };

describe('planSwitch', () => {
  it('switches to device A when turned right', () => {
    expect(planSwitch(1, settings, 'device-b')).toEqual({ kind: 'switch', deviceId: 'device-a' });
    expect(planSwitch(5, settings, null)).toEqual({ kind: 'switch', deviceId: 'device-a' });
  });

  it('switches to device B when turned left', () => {
    expect(planSwitch(-1, settings, 'device-a')).toEqual({ kind: 'switch', deviceId: 'device-b' });
    expect(planSwitch(-3, settings, 'other')).toEqual({ kind: 'switch', deviceId: 'device-b' });
  });

  it('does nothing when already on the target', () => {
    expect(planSwitch(2, settings, 'device-a')).toEqual({ kind: 'already', deviceId: 'device-a' });
    expect(planSwitch(-2, settings, 'device-b')).toEqual({ kind: 'already', deviceId: 'device-b' });
  });

  it('ignores zero and bad ticks', () => {
    expect(planSwitch(0, settings, 'device-a')).toEqual({ kind: 'idle' });
    expect(planSwitch(Number.NaN, settings, 'device-a')).toEqual({ kind: 'idle' });
  });

  it('reports an unset side', () => {
    expect(planSwitch(1, { deviceB: 'device-b' }, null)).toEqual({ kind: 'unset' });
    expect(planSwitch(-1, { deviceA: 'device-a', deviceB: '' }, null)).toEqual({ kind: 'unset' });
  });
});
