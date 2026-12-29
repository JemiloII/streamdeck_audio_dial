import type { FeedbackPayload } from '@elgato/streamdeck';
import type { OutputDevice } from '../shared/audio_types.ts';

const SPEAKER_ICON = 'imgs/speaker.svg';
const MUTED_ICON = 'imgs/speaker_muted.svg';
const FALLBACK_TITLE = 'Output';
const VALUE_COLOR = '#ffffff';
const MUTED_COLOR = '#8a8a8a';

type DeviceLabel = {
  title: string;
  value: string;
};

export function splitDeviceName(name: string): DeviceLabel {
  const match = /^(.+?)\s*\((.+)\)\s*$/.exec(name);

  if (!match?.[1] || !match[2]) {
    return { title: FALLBACK_TITLE, value: name };
  }

  return { title: match[1], value: match[2] };
}

export function deviceFeedback(device: OutputDevice | null): FeedbackPayload {
  if (!device) {
    return noticeFeedback('No output device');
  }

  const { title, value } = splitDeviceName(device.name);
  const color = device.muted ? MUTED_COLOR : VALUE_COLOR;

  return {
    title,
    icon: device.muted ? MUTED_ICON : SPEAKER_ICON,
    value: { value, color },
  };
}

export function noticeFeedback(message: string): FeedbackPayload {
  return {
    title: FALLBACK_TITLE,
    icon: SPEAKER_ICON,
    value: { value: message, color: MUTED_COLOR },
  };
}
