import { describe, expect, it } from 'vitest';
import { encodePayload } from '../src/lib/qr/payload';

describe('QR payloads', () => {
  it('normalizes a website URL and encodes the destination directly', () => {
    expect(encodePayload({ type: 'website', value: 'example.com/path' })).toBe('https://example.com/path');
  });

  it('rejects unsafe URL schemes', () => {
    expect(() => encodePayload({ type: 'website', value: 'javascript:alert(1)' })).toThrow();
  });

  it('escapes Wi-Fi SSIDs', () => {
    expect(encodePayload({ type: 'wifi', value: 'Cafe;Guest' })).toContain('S:Cafe\\;Guest;');
  });

  it('preserves Hebrew contact names', () => {
    expect(encodePayload({ type: 'vcard', value: 'שלום לוי' })).toContain('FN:שלום לוי');
  });

  it('encodes Hebrew map searches', () => {
    expect(encodePayload({ type: 'location', value: 'תל אביב' })).toContain(encodeURIComponent('תל אביב'));
  });

  it('builds WhatsApp messages with encoded Unicode', () => {
    expect(encodePayload({ type: 'whatsapp', value: '501234567', fields: { countryCode: '972', message: 'שלום' } })).toBe('https://wa.me/972501234567?text=%D7%A9%D7%9C%D7%95%D7%9D');
  });

  it('builds a mailto URI with subject and body', () => {
    expect(encodePayload({ type: 'email', value: 'a@example.com', fields: { subject: 'Hello', body: 'שלום' } })).toContain('subject=Hello&body=');
  });

  it('builds a dated calendar event', () => {
    const payload = encodePayload({ type: 'event', value: 'Meeting', fields: { start: '2026-12-08T10:00:00Z', end: '2026-12-08T11:00:00Z' } });
    expect(payload).toContain('DTSTART:20261208T100000Z');
    expect(payload).toContain('DTEND:20261208T110000Z');
  });

  it('rejects reversed event dates', () => {
    expect(() => encodePayload({ type: 'event', value: 'Meeting', fields: { start: '2026-12-08T11:00:00Z', end: '2026-12-08T10:00:00Z' } })).toThrow();
  });

  it('preserves an IANA time zone for local event times', () => {
    const payload = encodePayload({ type: 'event', value: 'Meeting', fields: { start: '2026-12-08T10:00', end: '2026-12-08T11:00', timeZone: 'Asia/Jerusalem' } });
    expect(payload).toContain('DTSTART;TZID=Asia/Jerusalem:20261208T100000');
    expect(payload).toContain('DTEND;TZID=Asia/Jerusalem:20261208T110000');
  });

  it('builds geographic coordinates', () => {
    expect(encodePayload({ type: 'location', value: 'Coordinates', fields: { latitude: '32.08', longitude: '34.78' } })).toBe('geo:32.08,34.78');
  });

  it('builds direct file and social destinations', () => {
    for (const type of ['image', 'document', 'social'] as const) expect(encodePayload({ type, value: 'example.com/file' })).toBe('https://example.com/file');
  });

  it.each(['javascript:alert(1)', 'data:text/html,hello', 'ftp://example.com', 'file:///C:/secret'])('rejects unsafe destination %s', value => {
    expect(() => encodePayload({ type: 'social', value })).toThrow();
  });

  it('removes the domestic trunk zero from a WhatsApp number', () => {
    expect(encodePayload({ type: 'whatsapp', value: '050 123 4567', fields: { countryCode: '+972' } })).toBe('https://wa.me/972501234567');
  });

  it('requires both coordinates when coordinate input is used', () => {
    expect(() => encodePayload({ type: 'location', value: 'Coordinates', fields: { longitude: '34.78' } })).toThrow();
  });

  it('rejects invalid coordinates outside geographic bounds', () => {
    expect(() => encodePayload({ type: 'location', value: 'Coordinates', fields: { latitude: '91', longitude: '34' } })).toThrow();
    expect(() => encodePayload({ type: 'location', value: 'Coordinates', fields: { latitude: '32', longitude: '181' } })).toThrow();
  });
});
