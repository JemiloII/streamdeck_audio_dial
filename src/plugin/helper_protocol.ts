import { isRecord, parseJson, parseOutputDevice, type OutputDevice } from '../shared/audio_types.ts';

export type HelperReply = {
  id: number;
  ok: boolean;
  body: Record<string, unknown>;
};

type HelperEvent = {
  event: 'defaultChanged' | 'volumeChanged';
  device: OutputDevice | null;
};

export type HelperMessage =
  | { kind: 'reply'; reply: HelperReply }
  | { kind: 'event'; event: HelperEvent };

function parseEvent(body: Record<string, unknown>): HelperMessage | null {
  const { event, device } = body;

  if (event !== 'defaultChanged' && event !== 'volumeChanged') {
    return null;
  }

  return { kind: 'event', event: { event, device: parseOutputDevice(device) } };
}

export function parseHelperLine(line: string): HelperMessage | null {
  const body = parseJson(line);

  if (!isRecord(body)) {
    return null;
  }

  if (typeof body.id === 'number' && typeof body.ok === 'boolean') {
    const reply: HelperReply = {
      id: body.id,
      ok: body.ok,
      body,
    };

    return { kind: 'reply', reply };
  }

  return parseEvent(body);
}
