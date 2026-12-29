export type PlaybackDevice = {
  id: string;
  name: string;
};

export type OutputDevice = {
  id: string;
  name: string;
  muted: boolean;
  volume: number;
};

export type OutputSwitchSettings = {
  deviceA?: string;
  deviceB?: string;
};

export type DeviceSlot = keyof OutputSwitchSettings;

export const DEVICE_LIST_REQUEST = 'devices';

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch(error) {
    return null;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parsePlaybackDevice(value: unknown): PlaybackDevice | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string') {
    return null;
  }

  return { id: value.id, name: value.name };
}

export function parseDeviceList(value: unknown): PlaybackDevice[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const devices = value.map(parsePlaybackDevice);

  return devices.filter((device): device is PlaybackDevice => device !== null);
}

export function parseOutputDevice(value: unknown): OutputDevice | null {
  const device = parsePlaybackDevice(value);

  if (!device || !isRecord(value) || typeof value.muted !== 'boolean' || typeof value.volume !== 'number') {
    return null;
  }

  return {
    ...device,
    muted: value.muted,
    volume: value.volume,
  };
}

export function parseSettings(value: unknown): OutputSwitchSettings {
  if (!isRecord(value)) {
    return {};
  }

  const settings: OutputSwitchSettings = {};

  if (typeof value.deviceA === 'string') {
    settings.deviceA = value.deviceA;
  }

  if (typeof value.deviceB === 'string') {
    settings.deviceB = value.deviceB;
  }

  return settings;
}
