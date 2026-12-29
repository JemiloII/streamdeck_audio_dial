import type { FeedbackPayload } from '@elgato/streamdeck';
import type { OutputDevice, OutputSwitchSettings } from '../shared/audio_types.ts';
import type { AudioBackend, PluginLogger } from './audio_backend.ts';
import { deviceFeedback, noticeFeedback } from './dial_feedback.ts';
import { planSwitch } from './switch_plan.ts';

const NOTICE_MS = 2000;
const MAX_QUEUED_ROUNDS = 4;

export type DialSurface = {
  id: string;
  setFeedback(payload: FeedbackPayload): Promise<void>;
};

export type RotateRequest = {
  surface: DialSurface;
  ticks: number;
  settings: OutputSwitchSettings;
};

export class OutputSwitchController {
  readonly #backend: AudioBackend;
  readonly #logger: PluginLogger;
  readonly #surfaces = new Map<string, DialSurface>();
  readonly #notices = new Map<string, NodeJS.Timeout>();
  readonly #warnedMissing = new Set<string>();
  #queued: RotateRequest | null = null;
  #busy = false;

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

  async rotate(request: RotateRequest): Promise<void> {
    if (this.#busy) {
      this.#queued = request;

      return;
    }

    this.#busy = true;

    try {
      await this.#drain(request);
    } finally {
      this.#busy = false;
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

  async #drain(first: RotateRequest): Promise<void> {
    let next: RotateRequest | null = first;

    for (let round = 0; next && round < MAX_QUEUED_ROUNDS; round++) {
      this.#queued = null;
      await this.#applyRotation(next);
      next = this.#queued;
    }

    this.#queued = null;
  }

  async #applyRotation({ surface, ticks, settings }: RotateRequest): Promise<void> {
    const current = await this.#backend.current();
    const plan = planSwitch(ticks, settings, current?.id ?? null);

    if (plan.kind === 'unset') {
      await this.#notice(surface, 'Pick devices in settings');

      return;
    }

    if (plan.kind === 'switch') {
      await this.#switchTo(surface, plan.deviceId);
    }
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

    await surface.setFeedback(noticeFeedback(message));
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

    await surface.setFeedback(deviceFeedback(device));
  }
}
