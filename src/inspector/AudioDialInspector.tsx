import { DevicePicker } from './components/DevicePicker/DevicePicker.tsx';
import { StatusNote } from './components/StatusNote/StatusNote.tsx';
import './AudioDialInspector.scss';

export function AudioDialInspector() {
  return (
    <main className="audio-dial-inspector">
      <DevicePicker slot="deviceA" label="Device A" />
      <DevicePicker slot="deviceB" label="Device B" />
      <StatusNote />
    </main>
  );
}
