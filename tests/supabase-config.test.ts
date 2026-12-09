import { afterEach, describe, expect, it, vi } from 'vitest';
import { supabasePublicConfig } from '../src/lib/supabase/config';

afterEach(() => vi.unstubAllEnvs());

describe('Supabase public configuration', () => {
  it('stays unavailable when credentials are missing', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', '');
    expect(supabasePublicConfig()).toBeNull();
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
    expect(supabasePublicConfig()).toBeNull();
  });

  it('accepts an HTTPS project URL and publishable key', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_example');
    expect(supabasePublicConfig()).toEqual({ url: 'https://example.supabase.co', publishableKey: 'sb_publishable_example' });
  });

  it('rejects insecure remote URLs and invalid schemes', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_example');
    for (const url of ['http://example.supabase.co', 'ftp://example.supabase.co', 'not-a-url']) {
      vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', url);
      expect(supabasePublicConfig()).toBeNull();
    }
  });

  it('permits HTTP only for local development', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_example');
    for (const url of ['http://localhost:54321', 'http://127.0.0.1:54321']) {
      vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', url);
      expect(supabasePublicConfig()?.url).toBe(url);
    }
  });
});
