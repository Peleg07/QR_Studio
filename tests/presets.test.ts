import { describe,expect,it } from 'vitest';
import { colorPresets,contrastRatio } from '../src/lib/qr/presets';

describe('QR color presets', () => {
  it('provides twelve distinct high-contrast palettes', () => {
    expect(colorPresets).toHaveLength(12);
    expect(new Set(colorPresets.map(item => item.name)).size).toBe(12);
    for (const preset of colorPresets) expect(contrastRatio(preset.foreground,preset.background)).toBeGreaterThanOrEqual(4.5);
  });
});
