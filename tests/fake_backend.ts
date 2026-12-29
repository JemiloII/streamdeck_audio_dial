import { vi } from 'vitest';
import type { FeedbackPayload } from '@elgato/streamdeck';
import type { AudioBackend, DeviceListener } from '../src/plugin/audio_backend.ts';
import type { DialSurface } from '../src/plugin/output_switch_controller.ts';
import type { OutputDevice, PlaybackDevice } from '../src/shared/audio_types.ts';

export const SPEAKERS: PlaybackDevice = { id: 'speakers-id', name: 'Speakers (Focusrite USB Audio)' };
export const HEADSET: PlaybackDevice = { id: 'headset-id', name: 'Headphones (PRO X Wireless Gaming Headset)' };

export class FakeBackend implements AudioBackend {
  connected: PlaybackDevice[] = [SPEAKERS, HEADSET];
  device: OutputDevice | null = { ...SPEAKERS, muted: false };
  readonly listeners: DeviceListener[] = [];
  readonly setDefaultCalls: string[] = [];

  list(): Promise<PlaybackDevice[] | null> {
    return Promise.resolve(this.connected);
  }

  current(): Promise<OutputDevice | null> {
    return Promise.resolve(this.device);
  }

  setDefault(deviceId: string): Promise<OutputDevice | null> {
    this.setDefaultCalls.push(deviceId);
    const found = this.connected.find((device) => device.id === deviceId);

    if (!found) {
      return Promise.resolve(null);
    }

    this.device = { ...found, muted: false };

    return Promise.resolve(this.device);
  }

  toggleMute(): Promise<boolean | null> {
    if (!this.device) {
      return Promise.resolve(null);
    }

    this.device = { ...this.device, muted: !this.device.muted };

    return Promise.resolve(this.device.muted);
  }

  onChange(listener: DeviceListener): void {
    this.listeners.push(listener);
  }
}

export function fakeSurface(id = 'dial-1'): DialSurface & { shown: FeedbackPayload[] } {
  const shown: FeedbackPayload[] = [];

  return {
    id,
    shown,
    setFeedback: vi.fn((payload: FeedbackPayload) => {
      shown.push(payload);

      return Promise.resolve();
    }),
  };
}

export function fakeLogger() {
  return {
    info: vi.fn(),
    warn: vi.fn(),
  };
}
