import { describe, expect, it } from 'vitest';
import { splitDeviceName } from '../src/plugin/dial_feedback.ts';
import { parseHelperLine } from '../src/plugin/helper_protocol.ts';

describe('parseHelperLine', () => {
  it('reads replies', () => {
    const message = parseHelperLine('{"id":3,"ok":true,"muted":true}');

    expect(message).toMatchObject({ kind: 'reply', reply: { id: 3, ok: true } });
  });

  it('reads change events', () => {
    const line = '{"event":"defaultChanged","device":{"id":"x","name":"Speakers (USB)","muted":false}}';

    expect(parseHelperLine(line)).toEqual({
      kind: 'event',
      event: {
        event: 'defaultChanged',
        device: {
          id: 'x',
          name: 'Speakers (USB)',
          muted: false,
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

describe('splitDeviceName', () => {
  it('splits endpoint and adapter', () => {
    expect(splitDeviceName('Headphones (2- PRO X Wireless Gaming Headset)')).toEqual({
      title: 'Headphones',
      value: '2- PRO X Wireless Gaming Headset',
    });
  });

  it('keeps names without an adapter part', () => {
    expect(splitDeviceName('Studio Monitors')).toEqual({ title: 'Output', value: 'Studio Monitors' });
  });
});
