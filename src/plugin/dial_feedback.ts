import type { FeedbackPayload } from '@elgato/streamdeck';
import type { OutputDevice } from '../shared/audio_types.ts';

const SPEAKER_ICON = 'imgs/speaker.svg';
const MUTED_ICON = 'imgs/speaker_muted.svg';
const BAR_COLOR = '#FFF';
const INACTIVE_BAR_COLOR = '#454545';

export function deviceIcon(device: OutputDevice | null): string {
  return device?.muted ? MUTED_ICON : SPEAKER_ICON;
}

export function deviceFeedback(device: OutputDevice | null): FeedbackPayload {
  return {
    title: device?.name ?? 'No output device',
    icon: deviceIcon(device),
    indicator: { value: device?.volume ?? 0, bar_fill_c: device ? BAR_COLOR : INACTIVE_BAR_COLOR },
    value: device ? `${device.volume}%` : '',
  };
}
