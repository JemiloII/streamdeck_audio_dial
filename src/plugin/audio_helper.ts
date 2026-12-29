import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';
import { parseDeviceList, parseOutputDevice, type OutputDevice, type PlaybackDevice } from '../shared/audio_types.ts';
import type { AudioBackend, DeviceListener, PluginLogger } from './audio_backend.ts';
import { parseHelperLine, type HelperMessage, type HelperReply } from './helper_protocol.ts';

const REQUEST_TIMEOUT_MS = 3000;
const RESTART_BASE_DELAY_MS = 500;
const RESTART_MAX_DELAY_MS = 30_000;
const MAX_RESTARTS = 40;
const STABLE_RUN_MS = 60_000;

type PendingRequest = {
  resolve: (reply: HelperReply | null) => void;
  timer: NodeJS.Timeout;
};

type HelperCommand =
  | { cmd: 'list' | 'get' | 'toggleMute' }
  | { cmd: 'setDefault'; deviceId: string }
  | { cmd: 'adjustVolume'; delta: number };

export class AudioHelper implements AudioBackend {
  readonly #exePath: string;
  readonly #logger: PluginLogger;
  readonly #pending = new Map<number, PendingRequest>();
  readonly #listeners = new Set<DeviceListener>();
  #child: ChildProcessWithoutNullStreams | null = null;
  #current: OutputDevice | null = null;
  #nextId = 1;
  #restarts = 0;
  #startedAt = 0;
  #stopped = false;

  constructor(exePath: string, logger: PluginLogger) {
    this.#exePath = exePath;
    this.#logger = logger;
  }

  start(): void {
    this.#stopped = false;
    this.#spawn();
  }

  stop(): void {
    this.#stopped = true;
    this.#child?.kill();
  }

  onChange(listener: DeviceListener): void {
    this.#listeners.add(listener);
  }

  async list(): Promise<PlaybackDevice[] | null> {
    const reply = await this.#request({ cmd: 'list' });

    return reply?.ok ? parseDeviceList(reply.body.devices) : null;
  }

  async current(): Promise<OutputDevice | null> {
    if (this.#current) {
      return this.#current;
    }

    const reply = await this.#request({ cmd: 'get' });
    this.#current = reply?.ok ? parseOutputDevice(reply.body.device) : null;

    return this.#current;
  }

  setDefault(deviceId: string): Promise<OutputDevice | null> {
    return this.#changeDevice({ cmd: 'setDefault', deviceId });
  }

  adjustVolume(delta: number): Promise<OutputDevice | null> {
    return this.#changeDevice({ cmd: 'adjustVolume', delta });
  }

  async toggleMute(): Promise<boolean | null> {
    const reply = await this.#request({ cmd: 'toggleMute' });
    const muted = reply?.ok ? reply.body.muted : null;

    if (typeof muted !== 'boolean') {
      return null;
    }

    if (this.#current) {
      this.#update({ ...this.#current, muted });
    }

    return muted;
  }

  async #changeDevice(command: HelperCommand): Promise<OutputDevice | null> {
    const reply = await this.#request(command);
    const device = reply?.ok ? parseOutputDevice(reply.body.device) : null;

    if (device) {
      this.#update(device);
    }

    return device;
  }

  #spawn(): void {
    const child = spawn(this.#exePath, [], { windowsHide: true });
    this.#child = child;
    this.#startedAt = Date.now();

    createInterface({ input: child.stdout }).on('line', (line) => this.#receive(line));
    createInterface({ input: child.stderr }).on('line', (line) => this.#logger.warn(`audio helper: ${line}`));
    child.stdin.on('error', (error) => this.#logger.warn(`audio helper input closed: ${error.message}`));
    child.once('error', (error) => this.#handleGone(child, `failed: ${error.message}`));
    child.once('exit', (code) => this.#handleGone(child, `exited with code ${String(code)}`));

    this.#request({ cmd: 'get' })
      .then((reply) => this.#update(reply?.ok ? parseOutputDevice(reply.body.device) : null))
      .catch((error: unknown) => this.#logger.warn(`audio helper first read failed: ${String(error)}`));
  }

  #handleGone(child: ChildProcessWithoutNullStreams, reason: string): void {
    if (this.#child !== child) {
      return;
    }

    this.#child = null;
    this.#failPending();

    if (this.#stopped) {
      return;
    }

    this.#scheduleRestart(reason);
  }

  #scheduleRestart(reason: string): void {
    if (Date.now() - this.#startedAt > STABLE_RUN_MS) {
      this.#restarts = 0;
    }

    if (this.#restarts >= MAX_RESTARTS) {
      this.#logger.warn(`audio helper ${reason}; giving up after ${MAX_RESTARTS} restarts`);

      return;
    }

    const delay = Math.min(RESTART_BASE_DELAY_MS * 2 ** this.#restarts, RESTART_MAX_DELAY_MS);
    this.#restarts += 1;
    this.#logger.warn(`audio helper ${reason}; restarting in ${delay} ms`);
    setTimeout(() => this.#spawn(), delay);
  }

  #failPending(): void {
    for (const [id, pending] of this.#pending) {
      clearTimeout(pending.timer);
      pending.resolve(null);
      this.#pending.delete(id);
    }
  }

  #request(command: HelperCommand): Promise<HelperReply | null> {
    const child = this.#child;

    if (!child) {
      return Promise.resolve(null);
    }

    const id = this.#nextId;
    this.#nextId += 1;

    return new Promise((resolve) => {
      const timer = setTimeout(() => this.#expire(id, command.cmd), REQUEST_TIMEOUT_MS);
      this.#pending.set(id, { resolve, timer });
      child.stdin.write(`${JSON.stringify({ id, ...command })}\n`);
    });
  }

  #expire(id: number, command: string): void {
    const pending = this.#pending.get(id);

    if (!pending) {
      return;
    }

    this.#pending.delete(id);
    this.#logger.warn(`audio helper did not answer ${command} within ${REQUEST_TIMEOUT_MS} ms`);
    pending.resolve(null);
  }

  #receive(line: string): void {
    const message = parseHelperLine(line);

    if (!message) {
      this.#logger.warn(`audio helper sent an unreadable line: ${line.slice(0, 200)}`);

      return;
    }

    this.#dispatch(message);
  }

  #dispatch(message: HelperMessage): void {
    if (message.kind === 'event') {
      this.#update(message.event.device);

      return;
    }

    const pending = this.#pending.get(message.reply.id);

    if (!pending) {
      return;
    }

    clearTimeout(pending.timer);
    this.#pending.delete(message.reply.id);
    pending.resolve(message.reply);
  }

  #update(device: OutputDevice | null): void {
    const previous = this.#current;
    const sameDevice = device?.id === previous?.id;
    const sameSound = device?.muted === previous?.muted && device?.volume === previous?.volume;
    const unchanged = sameDevice && sameSound;
    this.#current = device;

    if (unchanged) {
      return;
    }

    for (const listener of this.#listeners) {
      listener(device);
    }
  }
}
