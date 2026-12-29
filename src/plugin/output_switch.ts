import streamDeck, {
  SingletonAction,
  type DialDownEvent,
  type DialRotateEvent,
  type SendToPluginEvent,
  type TouchTapEvent,
  type WillAppearEvent,
  type WillDisappearEvent,
} from '@elgato/streamdeck';
import type { JsonValue } from '@elgato/utils';
import { DEVICE_LIST_REQUEST, isRecord, parseSettings, type OutputSwitchSettings } from '../shared/audio_types.ts';
import type { AudioBackend } from './audio_backend.ts';
import type { OutputSwitchController, RotateRequest } from './output_switch_controller.ts';

const OUTPUT_SWITCH_UUID = 'com.shibiko.audiodial.output-switch';

export class OutputSwitch extends SingletonAction<OutputSwitchSettings> {
  override readonly manifestId = OUTPUT_SWITCH_UUID;
  readonly #backend: AudioBackend;
  readonly #controller: OutputSwitchController;

  constructor(backend: AudioBackend, controller: OutputSwitchController) {
    super();
    this.#backend = backend;
    this.#controller = controller;
  }

  override async onWillAppear(ev: WillAppearEvent<OutputSwitchSettings>): Promise<void> {
    if (ev.action.isDial()) {
      await this.#controller.show(ev.action);
    }
  }

  override onWillDisappear(ev: WillDisappearEvent<OutputSwitchSettings>): void {
    this.#controller.hide(ev.action.id);
  }

  override async onDialRotate(ev: DialRotateEvent<OutputSwitchSettings>): Promise<void> {
    const request: RotateRequest = {
      surface: ev.action,
      ticks: ev.payload.ticks,
      settings: parseSettings(ev.payload.settings),
    };

    await this.#controller.rotate(request);
  }

  override async onDialDown(ev: DialDownEvent<OutputSwitchSettings>): Promise<void> {
    await this.#controller.toggleMute(ev.action);
  }

  override async onTouchTap(ev: TouchTapEvent<OutputSwitchSettings>): Promise<void> {
    await this.#controller.toggleMute(ev.action);
  }

  override async onSendToPlugin(ev: SendToPluginEvent<JsonValue, OutputSwitchSettings>): Promise<void> {
    if (!isRecord(ev.payload) || ev.payload.request !== DEVICE_LIST_REQUEST) {
      return;
    }

    const devices = await this.#backend.list();

    await streamDeck.ui.sendToPropertyInspector({ devices: devices ?? [] });
  }
}
