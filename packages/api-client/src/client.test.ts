import { describe, expect, it, vi } from 'vite-plus/test';
import { ApiError, createApiClient, getCarImageUrl, getLocationImageUrl } from './client';

describe('@castline/api-client', () => {
  it('builds query strings for filtered car list requests', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [],
          total: 0,
          limit: 24,
          offset: 0,
          has_more: false,
          next_cursor: null,
          summary: {
            total_entries: 0,
            total_quantity: 0,
            favourites_count: 0,
            archived_count: 0,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const client = createApiClient({ fetchImpl: mockFetch });
    const res = await client.cars.list({
      q: 'porsche',
      is_favourite: true,
      limit: 24,
      colour: undefined,
    });
    expect(res.total).toBe(0);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const calledUrl = String(mockFetch.mock.calls[0]?.[0]);
    expect(calledUrl).toBe('/api/cars?q=porsche&is_favourite=true&limit=24');
  });

  it('parses structured ApiError envelope on non-2xx responses', async () => {
    const mockFetch = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            error: {
              code: 'not_found',
              message: 'car not found',
              request_id: 'req-42',
            },
          }),
          {
            status: 404,
            headers: { 'Content-Type': 'application/json', 'X-Request-Id': 'req-42' },
          },
        ),
      ),
    );
    const client = createApiClient({ fetchImpl: mockFetch });
    await expect(client.cars.get('00000000-0000-0000-0000-000000000001')).rejects.toThrow(ApiError);
    try {
      await client.cars.get('00000000-0000-0000-0000-000000000001');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.status).toBe(404);
      expect(apiErr.code).toBe('not_found');
      expect(apiErr.requestId).toBe('req-42');
    }
  });

  it('handles 204 No Content on delete', async () => {
    const mockFetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    const client = createApiClient({ fetchImpl: mockFetch });
    const res = await client.cars.remove('abc');
    expect(res).toBeUndefined();
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/cars/abc',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('formats media image URLs safely', () => {
    expect(getCarImageUrl('img-1', 'thumb')).toBe('/api/media/cars/img-1/thumb');
    expect(getCarImageUrl('img-1', 'original', 'https://castline.local/')).toBe(
      'https://castline.local/api/media/cars/img-1/original',
    );
  });

  it('posts bulk car actions with JSON body', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ affected: 2, action: 'archive', errors: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const client = createApiClient({ fetchImpl: mockFetch });
    const res = await client.cars.bulk({ action: 'archive', car_ids: ['a', 'b'] });
    expect(res.affected).toBe(2);
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/cars/bulk',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ action: 'archive', car_ids: ['a', 'b'] }),
      }),
    );
  });

  it('supports location media URLs, unassign delete param, and code lookup', async () => {
    expect(getLocationImageUrl('loc-img', 'thumb')).toBe('/api/media/locations/loc-img/thumb');
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            kind: 'location',
            id: 'loc-1',
            name: 'Shelf 1',
            short_code: 'LOC-0001',
            url_path: '/storage/loc-1',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    const client = createApiClient({ fetchImpl: mockFetch });
    await client.locations.remove('loc-1', { unassignCars: true });
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/locations/loc-1?unassign_cars=true',
      expect.objectContaining({ method: 'DELETE' }),
    );
    const qr = await client.lookup.resolve('LOC-0001');
    expect(qr.url_path).toBe('/storage/loc-1');
  });

  it('calls AI status and identify endpoints', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ enabled: true, model: 'gpt-4.1-mini' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            vehicle_model: '911 GT3 RS',
            diecast_manufacturer: 'Mini GT',
            confidence: 'high',
            model_used: 'gpt-4.1-mini',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    const client = createApiClient({ fetchImpl: mockFetch });
    const status = await client.ai.status();
    expect(status.enabled).toBe(true);
    expect(status.model).toBe('gpt-4.1-mini');

    const identified = await client.cars.identify(
      new Blob(['img'], { type: 'image/png' }),
      'a.png',
    );
    expect(identified.vehicle_model).toBe('911 GT3 RS');
    expect(mockFetch.mock.calls[1]?.[0]).toBe('/api/cars/identify');
    expect(mockFetch.mock.calls[1]?.[1]?.method).toBe('POST');
    expect(mockFetch.mock.calls[1]?.[1]?.body).toBeInstanceOf(FormData);
  });
});
