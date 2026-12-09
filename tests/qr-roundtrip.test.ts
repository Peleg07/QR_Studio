import { describe, expect, it } from 'vitest';
import QRCode from 'qrcode';
import { PNG } from 'pngjs';
import { BinaryBitmap, DecodeHintType, HybridBinarizer, QRCodeReader, RGBLuminanceSource } from '@zxing/library';
import { encodePayload } from '../src/lib/qr/payload';

async function decodeGenerated(payload: string): Promise<string> {
  const buffer = await QRCode.toBuffer(payload, { type: 'png', width: 1024, margin: 4, errorCorrectionLevel: 'M' });
  const png = PNG.sync.read(buffer);
  const pixels = new Uint8ClampedArray(png.width * png.height);
  for (let i = 0; i < pixels.length; i++) {
    const offset = i * 4;
    pixels[i] = Math.round(.299 * png.data[offset] + .587 * png.data[offset + 1] + .114 * png.data[offset + 2]);
  }
  const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(pixels, png.width, png.height)));
  const hints = new Map<DecodeHintType, unknown>([[DecodeHintType.PURE_BARCODE, true]]);
  return new QRCodeReader().decode(bitmap, hints).getText();
}

describe('real QR round trips', () => {
  it.each([
    { type: 'website' as const, value: 'https://example.com/menu' },
    { type: 'wifi' as const, value: 'Cafe;Guest', fields: { security: 'WPA', password: 'a:b;c' } },
    { type: 'vcard' as const, value: 'שלום', fields: { lastName: 'לוי', email: 'a@example.com' } },
    { type: 'email' as const, value: 'a@example.com', fields: { subject: 'שלום' } },
    { type: 'whatsapp' as const, value: '0501234567', fields: { countryCode: '972', message: 'שלום' } },
    { type: 'location' as const, value: 'תל אביב' },
    { type: 'social' as const, value: 'https://instagram.com/example' },
    { type: 'image' as const, value: 'https://example.com/image.png' },
    { type: 'document' as const, value: 'https://example.com/menu.pdf' },
    { type: 'event' as const, value: 'Meeting', fields: { start: '2026-12-08T10:00:00Z', end: '2026-12-08T11:00:00Z' } },
  ])('decodes $type to its exact payload', async input => {
    const expected = encodePayload(input);
    expect(await decodeGenerated(expected)).toBe(expected);
  });
});
