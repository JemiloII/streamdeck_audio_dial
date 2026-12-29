import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OutputSwitchController, type DialSurface } from '../src/plugin/output_switch_controller.ts';
import type { OutputSwitchSettings } from '../src/shared/audio_types.ts';
import { FakeBackend, HEADSET, SPEAKERS, fakeLogger, fakeSurface } from './fake_backend.ts';

const picks: OutputSwitchSettings = { deviceA: HEADSET.id, deviceB: SPEAKERS.id };

function valueText(payload: unknown): unknown {
  return (payload as { value: { value: string } }).value.value;
}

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

function turn(controller: OutputSwitchController, surface: DialSurface, ticks: number, settings = picks) {
  const request = {
    surface,
    ticks,
    settings,
  };

  return controller.rotate(request);
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('rotation', () => {
  it('turning right switches to device A, left to device B', async () => {
    const { backend, controller, surface } = setup();
    await controller.show(surface);

    await turn(controller, surface, 1);
    expect(backend.device?.id).toBe(HEADSET.id);

    await turn(controller, surface, -2);
    expect(backend.device?.id).toBe(SPEAKERS.id);
    expect(backend.setDefaultCalls).toEqual([HEADSET.id, SPEAKERS.id]);
  });

  it('does not call the helper when already on the target device', async () => {
    const { backend, controller, surface } = setup();

    await turn(controller, surface, -1);
    await turn(controller, surface, -4);

    expect(backend.setDefaultCalls).toEqual([]);
  });

  it('shows Not connected, stays put and warns once for a missing device', async () => {
    const { backend, logger, controller, surface } = setup();
    backend.connected = [SPEAKERS];
    await controller.show(surface);

    await turn(controller, surface, 1);
    await turn(controller, surface, 1);

    expect(backend.device?.id).toBe(SPEAKERS.id);
    expect(valueText(surface.shown.at(-1))).toBe('Not connected');
    expect(logger.warn).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(2500);
    expect(valueText(surface.shown.at(-1))).toBe('Focusrite USB Audio');
  });

  it('asks for setup when a side has no device', async () => {
    const { backend, controller, surface } = setup();

    await turn(controller, surface, 1, {});

    expect(backend.setDefaultCalls).toEqual([]);
    expect(valueText(surface.shown.at(-1))).toBe('Pick devices in settings');
  });

  it('queues a rotation that arrives while a switch is running', async () => {
    const { backend, controller, surface } = setup();

    const running = turn(controller, surface, 1);
    const queued = turn(controller, surface, -1);
    await Promise.all([running, queued]);

    expect(backend.setDefaultCalls).toEqual([HEADSET.id, SPEAKERS.id]);
  });
});

describe('display and mute', () => {
  it('shows the current device split into title and value', async () => {
    const { controller, surface } = setup();

    await controller.show(surface);

    expect(surface.shown.at(-1)).toMatchObject({
      title: 'Speakers',
      icon: 'imgs/speaker.svg',
      value: { value: 'Focusrite USB Audio' },
    });
  });

  it('press toggles mute and shows the muted icon', async () => {
    const { backend, controller, surface } = setup();
    await controller.show(surface);

    await controller.toggleMute(surface);
    expect(backend.device?.muted).toBe(true);
    expect(surface.shown.at(-1)).toMatchObject({ icon: 'imgs/speaker_muted.svg' });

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
    listener?.({ ...HEADSET, muted: false });
    await vi.runAllTimersAsync();

    expect(valueText(first.shown.at(-1))).toBe('PRO X Wireless Gaming Headset');
    expect(second.shown).toHaveLength(1);
  });
});
