import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '../src/app/api/auth/callback/route';
import { userClient } from '../src/lib/supabase/server';

vi.mock('../src/lib/supabase/server', () => ({ userClient: vi.fn() }));

const request = (query: string) => new NextRequest(`https://studio.test/api/auth/callback?${query}`);
const exchange = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(userClient).mockResolvedValue({ auth: { exchangeCodeForSession: exchange } } as never);
  exchange.mockResolvedValue({ error: null });
});

describe('OAuth callback', () => {
  it('exchanges the code and returns to the English studio', async () => {
    const response = await GET(request('code=valid&next=%2Fen%2Fstudio'));
    expect(exchange).toHaveBeenCalledWith('valid');
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://studio.test/en/studio');
  });

  it('rejects external return URLs', async () => {
    const response = await GET(request('code=valid&next=https%3A%2F%2Fevil.test'));
    expect(response.headers.get('location')).toBe('https://studio.test/en/studio');
  });

  it('rejects old Hebrew return URLs', async () => {
    const response = await GET(request('code=valid&next=%2Fhe%2Fstudio'));
    expect(response.headers.get('location')).toBe('https://studio.test/en/studio');
  });

  it('rejects protocol-relative and backslash return URLs', async () => {
    for (const next of ['//evil.test', '/en/\\evil.test']) {
      const response = await GET(request(`code=valid&next=${encodeURIComponent(next)}`));
      expect(response.headers.get('location')).toBe('https://studio.test/en/studio');
    }
  });

  it('does not attempt an exchange when the code is absent', async () => {
    const response = await GET(request('next=%2Fen%2Fstudio'));
    expect(exchange).not.toHaveBeenCalled();
    expect(response.headers.get('location')).toBe('https://studio.test/en/auth?error=missing_code');
  });

  it('shows a callback error when session exchange fails', async () => {
    exchange.mockResolvedValueOnce({ error: new Error('invalid code') });
    const response = await GET(request('code=invalid&next=%2Fen%2Fstudio'));
    expect(response.headers.get('location')).toBe('https://studio.test/en/auth?error=callback');
  });
});
