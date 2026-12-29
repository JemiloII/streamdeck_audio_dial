import type { OutputDevice, PlaybackDevice } from '../shared/audio_types.ts';

export type DeviceListener = (device: OutputDevice | null) => void;

export type AudioBackend = {
  list(): Promise<PlaybackDevice[] | null>;
  current(): Promise<OutputDevice | null>;
  setDefault(deviceId: string): Promise<OutputDevice | null>;
  adjustVolume(delta: number): Promise<OutputDevice | null>;
  toggleMute():Promise<boolean | null>;
  onChange(listener: DeviceListener): void;
};

export type PluginLogger = {
  info(message: string): void;
  warn(message: string): void;
};
