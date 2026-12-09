import { expect, test } from '@playwright/test';

test('unconfigured auth and upload routes fail clearly without credentials', async ({ request }) => {
  const signOut = await request.post('/api/auth/signout');
  expect(signOut.status()).toBe(503);
  expect(await signOut.json()).toEqual({ error: 'Cloud authentication is not configured' });

  const upload = await request.post('/api/uploads/init', { headers: { Origin: 'http://127.0.0.1:3107' }, data: { filename: 'photo.png', mimeType: 'image/png', sizeBytes: 1024 } });
  expect(upload.status()).toBe(503);
  expect((await upload.json()).error).toMatch(/not configured/i);
});

test('OAuth callback rejects an external return URL when cloud config is absent', async ({ request }) => {
  const response = await request.get('/api/auth/callback?code=fake&next=https://example.com', { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  const location = response.headers().location;
  expect(new URL(location).pathname).toBe('/en/auth');
  expect(new URL(location).searchParams.get('cloud')).toBe('unavailable');
});

test('OAuth recovery callback keeps the selected Hebrew locale', async ({ request }) => {
  const response = await request.get('/api/auth/callback?code=fake&next=%2Fhe%2Fauth%3Fmode%3Dreset', { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  const location = new URL(response.headers().location);
  expect(location.pathname).toBe('/he/auth');
  expect(location.searchParams.get('cloud')).toBe('unavailable');
});

test('guest route remains accessible when Supabase is not configured', async ({ request }) => {
  const response = await request.get('/en/studio');
  expect(response.status()).toBe(200);
});

test('hosted file access reports an unavailable service without cloud config', async ({ request }) => {
  const response = await request.get('/files/00000000-0000-4000-8000-000000000001');
  expect(response.status()).toBe(503);
  expect(await response.text()).toContain('Hosted files are unavailable');
});
