import { create } from 'zustand';
import type { DeviceSlot, OutputSwitchSettings, PlaybackDevice } from '../../shared/audio_types.ts';
import { openInspectorSocket, parseInspectorLink, type InspectorLink, type SendMessage } from '../stream_deck_socket.ts';

type InspectorStatus = 'connecting' | 'loading' | 'ready' | 'disconnected';

type InspectorState = {
  status: InspectorStatus;
  devices: PlaybackDevice[];
  settings: OutputSwitchSettings;
  connect: (args: string[]) => void;
  chooseDevice: (slot: DeviceSlot, deviceId: string) => void;
};

declare global {
  interface Window {
    connectElgatoStreamDeckSocket?: (...args: string[]) => void;
  }
}

let activeLink: InspectorLink | null = null;
let sendToStreamDeck: SendMessage | null = null;

export const useInspectorStore = create<InspectorState>()((set, get) => ({
  status: 'connecting',
  devices: [],
  settings: {},
  connect: (args) => {
    const link = parseInspectorLink(args);

    if (!link) {
      set({ status: 'disconnected' });

      return;
    }

    activeLink = link;
    set({ settings: link.settings, status: 'loading' });
    sendToStreamDeck = openInspectorSocket(link, {
      onDevices: (devices) => set({ devices, status: 'ready' }),
      onSettings: (settings) => set({ settings }),
      onClosed: () => set({ status: 'disconnected' }),
    });
  },
  chooseDevice: (slot, deviceId) => {
    const { settings } = get();
    const next: OutputSwitchSettings = { ...settings, [slot]: deviceId };
    set({ settings: next });

    if (!activeLink || !sendToStreamDeck) {
      return;
    }

    const message = {
      event: 'setSettings',
      context: activeLink.context,
      payload: next,
    };

    sendToStreamDeck(message);
  },
}));

function connectElgatoStreamDeckSocket(...args: string[]): void {
  const { connect } = useInspectorStore.getState();
  connect(args);
}

window.connectElgatoStreamDeckSocket = connectElgatoStreamDeckSocket;
