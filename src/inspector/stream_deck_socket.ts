import {
  DEVICE_LIST_REQUEST,
  isRecord,
  parseDeviceList,
  parseJson,
  parseSettings,
  type OutputSwitchSettings,
  type PlaybackDevice,
} from '../shared/audio_types.ts';

export type InspectorLink = {
  port: string;
  context: string;
  registerEvent: string;
  actionUuid: string;
  settings: OutputSwitchSettings;
};

export type SocketHandlers = {
  onDevices: (devices: PlaybackDevice[]) => void;
  onSettings: (settings: OutputSwitchSettings) => void;
  onClosed: () => void;
};

export type SendMessage = (message: Record<string, unknown>) => void;

export function parseInspectorLink(args: string[]): InspectorLink | null {
  const [port, context, registerEvent, , actionInfoText] = args;
  const actionInfo = parseJson(actionInfoText ?? '');

  if (!port || !context || !registerEvent || !isRecord(actionInfo) || typeof actionInfo.action !== 'string') {
    return null;
  }

  const payload = isRecord(actionInfo.payload) ? actionInfo.payload : {};

  return {
    port,
    context,
    registerEvent,
    actionUuid: actionInfo.action,
    settings: parseSettings(payload.settings),
  };
}

export function openInspectorSocket(link: InspectorLink, handlers: SocketHandlers): SendMessage {
  const socket = new WebSocket(`ws://127.0.0.1:${link.port}`);

  function send(message: Record<string, unknown>): void {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
    }
  }

  function handleOpen(): void {
    const deviceRequest = {
      event: 'sendToPlugin',
      action: link.actionUuid,
      context: link.context,
      payload: { request: DEVICE_LIST_REQUEST },
    };

    send({ event: link.registerEvent, uuid: link.context });
    send(deviceRequest);
  }

  function handleMessage(event: MessageEvent): void {
    const message = typeof event.data === 'string' ? parseJson(event.data) : null;
    const payload = isRecord(message) && isRecord(message.payload) ? message.payload : {};
    const kind = isRecord(message) ? message.event : null;

    if (kind === 'sendToPropertyInspector') {
      handlers.onDevices(parseDeviceList(payload.devices) ?? []);
    }

    if (kind === 'didReceiveSettings') {
      handlers.onSettings(parseSettings(payload.settings));
    }
  }

  socket.addEventListener('open', handleOpen);
  socket.addEventListener('message', handleMessage);
  socket.addEventListener('close', handlers.onClosed);

  return send;
}
