import type { ChangeEvent } from 'react';
import type { DeviceSlot } from '../../../shared/audio_types.ts';
import { useInspectorStore } from '../../stores/inspector_store.ts';
import './DevicePicker.scss';

type DevicePickerProps = {
  slot: DeviceSlot;
  label: string;
  hint: string;
};

export function DevicePicker({ slot, label, hint }: DevicePickerProps) {
  const devices = useInspectorStore((state) => state.devices);
  const selected = useInspectorStore((state) => state.settings[slot] ?? '');
  const chooseDevice = useInspectorStore((state) => state.chooseDevice);
  const missing = selected !== '' && !devices.some((device) => device.id === selected);
  const fieldId = `device-picker-${slot}`;

  function handleChange(event: ChangeEvent<HTMLSelectElement>): void {
    chooseDevice(slot, event.target.value);
  }

  return (
    <div className="device-picker">
      <label className="device-picker__label" htmlFor={fieldId}>{label}</label>
      <div className="device-picker__field">
        <select id={fieldId} className="device-picker__select" value={selected} onChange={handleChange}>
          <option value="">Choose a device</option>
          {missing && <option value={selected}>Saved device (not connected)</option>}
          {devices.map((device) => (
            <option key={device.id} value={device.id}>{device.name}</option>
          ))}
        </select>
        <span className="device-picker__hint">{hint}</span>
      </div>
    </div>
  );
}
