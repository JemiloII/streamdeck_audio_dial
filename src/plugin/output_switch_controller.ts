import type { FeedbackPayload } from '@elgato/streamdeck';
import type { OutputDevice, OutputSwitchSettings } from '../shared/audio_types.ts';
import type { AudioBackend, PluginLogger } from './audio_backend.ts';
import { deviceFeedback, deviceIcon } from './dial_feedback.ts';
import { nextDeviceId } from './switch_plan.ts';

const NOTICE_MS = 2000;
const VOLUME_STEP = 3;

export type DialSurface = {
  id: string;
  setFeedback(payload: FeedbackPayload): Promise<void>;
  setImage(image: string): Promise<void>;
};

export class OutputSwitchController {
  readonly #backend: AudioBackend;
  readonly #logger: PluginLogger;
  readonly #surfaces = new Map<string, DialSurface>();
  readonly #notices = new Map<string, NodeJS.Timeout>();
  readonly #warnedMissing = new Set<string>();
  #switching = false;

  constructor(backend: AudioBackend, logger: PluginLogger) {
    this.#backend = backend;
    this.#logger = logger;
    backend.onChange((device) => this.#renderAllSafely(device));
  }

  async show(surface: DialSurface): Promise<void> {
    this.#surfaces.set(surface.id, surface);
    const device = await this.#backend.current();

    await this.#render(surface, device);
  }

  hide(surfaceId: string): void {
    this.#surfaces.delete(surfaceId);
    this.#clearNotice(surfaceId);
  }

  async adjustVolume(surface: DialSurface, ticks: number): Promise<void> {
    const device = await this.#backend.adjustVolume(ticks * VOLUME_STEP);

    if (!device) {
      await this.#notice(surface, 'No output device');

      return;
    }

    this.#clearNotice(surface.id);
    await this.#renderAll(device);
  }

  async switchDevice(surface: DialSurface, settings: OutputSwitchSettings): Promise<void> {
    if (this.#switching) {
      return;
    }

    this.#switching = true;

    try {
      await this.#switchToNext(surface, settings);
    } finally {
      this.#switching = false;
    }
  }

  async toggleMute(surface: DialSurface): Promise<void> {
    const muted = await this.#backend.toggleMute();

    if (muted === null) {
      await this.#notice(surface, 'No output device');

      return;
    }

    const device = await this.#backend.current();
    this.#clearNotice(surface.id);
    await this.#renderAll(device);
  }

  async #switchToNext(surface: DialSurface, settings: OutputSwitchSettings): Promise<void> {
    const current = await this.#backend.current();
    const deviceId = nextDeviceId(settings, current?.id ?? null);

    if (!deviceId) {
      await this.#notice(surface, 'Pick two devices');

      return;
    }

    await this.#switchTo(surface, deviceId);
  }

  async #switchTo(surface: DialSurface, deviceId: string): Promise<void> {
    const device = await this.#backend.setDefault(deviceId);

    if (!device) {
      this.#warnMissing(deviceId);
      await this.#notice(surface, 'Not connected');

      return;
    }

    this.#warnedMissing.delete(deviceId);
    this.#clearNotice(surface.id);
    await this.#renderAll(device);
  }

  #warnMissing(deviceId: string): void {
    if (this.#warnedMissing.has(deviceId)) {
      return;
    }

    this.#warnedMissing.add(deviceId);
    this.#logger.warn(`output device ${deviceId} is not connected; staying on the current device`);
  }

  #clearNotice(surfaceId: string): void {
    clearTimeout(this.#notices.get(surfaceId));
    this.#notices.delete(surfaceId);
  }

  async #notice(surface: DialSurface, message: string): Promise<void> {
    this.#clearNotice(surface.id);
    const timer = setTimeout(() => this.#endNotice(surface), NOTICE_MS);
    this.#notices.set(surface.id, timer);

    await surface.setFeedback({ title: message });
  }

  #endNotice(surface: DialSurface): void {
    this.#notices.delete(surface.id);

    this.#backend
      .current()
      .then((device) => this.#render(surface, device))
      .catch((error: unknown) => this.#logger.warn(`dial refresh failed: ${String(error)}`));
  }

  #renderAllSafely(device: OutputDevice | null): void {
    this.#renderAll(device).catch((error: unknown) => this.#logger.warn(`dial update failed: ${String(error)}`));
  }

  async #renderAll(device: OutputDevice | null): Promise<void> {
    const surfaces = [...this.#surfaces.values()];

    await Promise.all(surfaces.map((surface) => this.#render(surface, device)));
  }

  async #render(surface: DialSurface, device: OutputDevice | null): Promise<void> {
    if (this.#notices.has(surface.id)) {
      return;
    }

    await Promise.all([surface.setImage(deviceIcon(device)), surface.setFeedback(deviceFeedback(device))]);
  }
}
