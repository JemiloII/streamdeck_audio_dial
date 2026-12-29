import { describe, expect, it } from 'vitest';
import { parseHelperLine } from '../src/plugin/helper_protocol.ts';

describe('parseHelperLine', () => {
  it('reads replies', () => {
    const message = parseHelperLine('{"id":3,"ok":true,"muted":true}');

    expect(message).toMatchObject({ kind: 'reply', reply: { id: 3, ok: true } });
  });

  it('reads change events', () => {
    const line = '{"event":"defaultChanged","device":{"id":"x","name":"Speakers (USB)","muted":false,"volume":40}}';

    expect(parseHelperLine(line)).toEqual({
      kind: 'event',
      event: {
        event: 'defaultChanged',
        device: {
          id: 'x',
          name: 'Speakers (USB)',
          muted: false,
          volume: 40,
        },
      },
    });
  });

  it('rejects junk without throwing', () => {
    expect(parseHelperLine('not json')).toBeNull();
    expect(parseHelperLine('[1,2]')).toBeNull();
    expect(parseHelperLine('{"event":"other"}')).toBeNull();
  });
});
