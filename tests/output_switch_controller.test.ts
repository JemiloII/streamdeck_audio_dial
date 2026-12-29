import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OutputSwitchController } from '../src/plugin/output_switch_controller.ts';
import type { OutputSwitchSettings } from '../src/shared/audio_types.ts';
import { FakeBackend, HEADSET, SPEAKERS, fakeLogger, fakeSurface, outputOf } from './fake_backend.ts';

const picks: OutputSwitchSettings = { deviceA: HEADSET.id, deviceB: SPEAKERS.id };

function setup() {
  const backend = new FakeBackend();
  const logger = fakeLogger();
  const controller = new OutputSwitchController(backend, logger);
  const surface = fakeSurface();

  return {
    backend,
    logger,
    controller,
    surface,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('turning the dial', () => {
  it('moves the volume by three percent per tick', async () => {
    const { backend, controller, surface } = setup();
    await controller.show(surface);

    await controller.adjustVolume(surface, 2);
    expect(surface.shown.at(-1)).toMatchObject({ value: '56%', indicator: { value: 56 } });

    await controller.adjustVolume(surface, -1);
    expect(surface.shown.at(-1)).toMatchObject({ value: '53%', indicator: { value: 53 } });
    expect(backend.setDefaultCalls).toEqual([]);
  });

  it('says so when there is no output device', async () => {
    const { backend, controller, surface } = setup();
    backend.device = null;

    await controller.adjustVolume(surface, 1);

    expect(surface.shown.at(-1)).toEqual({ title: 'No output device' });
  });
});

describe('tapping the screen', () => {
  it('flips between the two devices', async () => {
    const { backend, controller, surface } = setup();
    await controller.show(surface);

    await controller.switchDevice(surface, picks);
    expect(surface.shown.at(-1)).toMatchObject({ title: HEADSET.name });

    await controller.switchDevice(surface, picks);
    expect(backend.setDefaultCalls).toEqual([HEADSET.id, SPEAKERS.id]);
  });

  it('ignores a tap that arrives while a switch is running', async () => {
    const { backend, controller, surface } = setup();

    await Promise.all([controller.switchDevice(surface, picks), controller.switchDevice(surface, picks)]);

    expect(backend.setDefaultCalls).toEqual([HEADSET.id]);
  });

  it('shows Not connected, stays put and warns once for a missing device', async () => {
    const { backend, logger, controller, surface } = setup();
    backend.connected = [SPEAKERS];
    await controller.show(surface);

    await controller.switchDevice(surface, picks);
    await controller.switchDevice(surface, picks);

    expect(backend.device?.id).toBe(SPEAKERS.id);
    expect(surface.shown.at(-1)).toEqual({ title: 'Not connected' });
    expect(logger.warn).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(2500);
    expect(surface.shown.at(-1)).toMatchObject({ title: SPEAKERS.name });
  });

  it('asks for setup until both devices are picked', async () => {
    const { backend, controller, surface } = setup();

    await controller.switchDevice(surface, { deviceA: HEADSET.id });

    expect(backend.setDefaultCalls).toEqual([]);
    expect(surface.shown.at(-1)).toEqual({ title: 'Pick two devices' });
  });
});

describe('display and mute', () => {
  it('shows the device name, volume and bar', async () => {
    const { controller, surface } = setup();

    await controller.show(surface);

    expect(surface.shown.at(-1)).toEqual({
      title: SPEAKERS.name,
      icon: 'imgs/speaker.svg',
      indicator: { value: 50, bar_fill_c: '#FFF' },
      value: '50%',
    });
  });

  it('press toggles mute and shows the muted icon', async () => {
    const { backend, controller, surface } = setup();
    await controller.show(surface);

    await controller.toggleMute(surface);
    expect(backend.device?.muted).toBe(true);
    expect(surface.shown.at(-1)).toMatchObject({ icon: 'imgs/speaker_muted.svg' });
    expect(surface.images.at(-1)).toBe('imgs/speaker_muted.svg');

    await controller.toggleMute(surface);
    expect(surface.shown.at(-1)).toMatchObject({ icon: 'imgs/speaker.svg' });
  });

  it('updates every visible dial when the default changes elsewhere', async () => {
    const { backend, controller } = setup();
    const first = fakeSurface('dial-1');
    const second = fakeSurface('dial-2');
    await controller.show(first);
    await controller.show(second);
    controller.hide('dial-2');

    const [listener] = backend.listeners;
    listener?.(outputOf(HEADSET));
    await vi.runAllTimersAsync();

    expect(first.shown.at(-1)).toMatchObject({ title: HEADSET.name });
    expect(second.shown).toHaveLength(1);
  });
});
