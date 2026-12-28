import { describe, expect, it } from 'vite-plus/test';
import { parsePublicError, resolvePublicMediaUrl } from './api';

describe('guest api helpers', () => {
  it('joins relative public media paths against configured base URL', () => {
    expect(
      resolvePublicMediaUrl('/api/public/media/cars/123/thumb', 'https://api.example.com/'),
    ).toBe('https://api.example.com/api/public/media/cars/123/thumb');
    expect(resolvePublicMediaUrl('/api/public/media/cars/123/thumb', '')).toBe(
      '/api/public/media/cars/123/thumb',
    );
    expect(resolvePublicMediaUrl(null, 'https://api.example.com')).toBeNull();
  });

  it('formats 429 rate-limit responses with Retry-After seconds', async () => {
    const res = new Response(JSON.stringify({ error: { message: 'Too many requests' } }), {
      status: 429,
      headers: { 'Retry-After': '42' },
    });
    expect(await parsePublicError(res)).toBe('Too many requests — please wait 42s and try again.');
  });
});
