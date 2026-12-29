import { useInspectorStore } from '../../stores/inspector_store.ts';
import './StatusNote.scss';

function statusText(status: string, deviceCount: number): string {
  if (status === 'connecting' || status === 'loading') {
    return 'Loading playback devices...';
  }

  if (status === 'disconnected') {
    return 'Lost connection to Stream Deck. Select the dial again to retry.';
  }

  if (deviceCount === 0) {
    return 'No playback devices found. Plug one in, then select the dial again.';
  }

  return 'Turn the dial for volume, press it to mute, tap the screen to switch between A and B.';
}

export function StatusNote() {
  const status = useInspectorStore((state) => state.status);
  const deviceCount = useInspectorStore((state) => state.devices.length);

  return <p className="status-note">{statusText(status, deviceCount)}</p>;
}
