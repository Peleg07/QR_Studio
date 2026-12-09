import { describe, expect, it } from 'vitest';
import { hasSameOrigin } from '../src/lib/supabase/origin';

const target = 'https://studio.example.com/api/uploads/init';
const request = (headers: Record<string,string>) => new Request(target, { method: 'POST', headers });

describe('same-origin mutation guard', () => {
  it('accepts an exact matching Origin', () => {
    expect(hasSameOrigin(request({ Origin: 'https://studio.example.com' }))).toBe(true);
  });

  it('rejects a different host, scheme, or port', () => {
    for (const origin of ['https://evil.example.com', 'http://studio.example.com', 'https://studio.example.com:8443']) {
      expect(hasSameOrigin(request({ Origin: origin }))).toBe(false);
    }
  });

  it('rejects malformed and opaque origins', () => {
    expect(hasSameOrigin(request({ Origin: 'not-a-url' }))).toBe(false);
    expect(hasSameOrigin(request({ Origin: 'null' }))).toBe(false);
  });

  it('uses same-origin fetch metadata only when Origin is absent', () => {
    expect(hasSameOrigin(request({ 'Sec-Fetch-Site': 'same-origin' }))).toBe(true);
    expect(hasSameOrigin(request({ 'Sec-Fetch-Site': 'same-site' }))).toBe(false);
    expect(hasSameOrigin(request({ 'Sec-Fetch-Site': 'cross-site' }))).toBe(false);
    expect(hasSameOrigin(request({}))).toBe(false);
  });

  it('does not allow fetch metadata to override a foreign Origin', () => {
    expect(hasSameOrigin(request({ Origin: 'https://evil.example.com', 'Sec-Fetch-Site': 'same-origin' }))).toBe(false);
  });
});
