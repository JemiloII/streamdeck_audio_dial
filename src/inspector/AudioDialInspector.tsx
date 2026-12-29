import { DevicePicker } from './components/DevicePicker/DevicePicker.tsx';
import { StatusNote } from './components/StatusNote/StatusNote.tsx';
import './AudioDialInspector.scss';

export function AudioDialInspector() {
  return (
    <main className="audio-dial-inspector">
      <DevicePicker slot="deviceA" label="Device A" hint="Turn the dial right" />
      <DevicePicker slot="deviceB" label="Device B" hint="Turn the dial left" />
      <StatusNote />
    </main>
  );
}
