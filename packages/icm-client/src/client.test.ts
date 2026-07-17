import { afterEach, describe, expect, it, vi } from 'vitest';

import { createIcmClient, IcmError } from './client';

function mockFetch(body: unknown, init: { status?: number; headers?: Record<string, string> } = {}) {
  const fn = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status: init.status ?? 200,
      headers: { 'Content-Type': 'application/json', ...init.headers },
    })
  );
  vi.stubGlobal('fetch', fn);

  return fn;
}

const client = createIcmClient({
  baseUrl: 'https://icm.example.com',
  channel: 'test-Site',
  locale: 'de_DE',
  currency: 'EUR',
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createIcmClient', () => {
  it('baut die REST-URL mit Matrix-Parametern für Locale und Währung', async () => {
    const fetchMock = mockFetch({ ok: true });

    await client.get('categories', { view: 'tree', limit: 2 });

    const url = fetchMock.mock.calls[0][0] as URL;
    expect(url.toString()).toBe(
      'https://icm.example.com/INTERSHOP/rest/WFS/test-Site/rest;loc=de_DE;cur=EUR/categories?view=tree&limit=2'
    );
  });

  it('lässt undefined-Parameter weg', async () => {
    const fetchMock = mockFetch({});

    await client.get('products', { searchTerm: 'kamera', sortKey: undefined });

    const url = fetchMock.mock.calls[0][0] as URL;
    expect(url.searchParams.has('sortKey')).toBe(false);
    expect(url.searchParams.get('searchTerm')).toBe('kamera');
  });

  it('merged Header case-insensitiv (Regression: doppelter Content-Type führte zu ICM 400)', async () => {
    const fetchMock = mockFetch({});

    await client.request('POST', 'orders', {
      body: { basket: 'b1' },
      headers: { 'content-type': 'application/json', Accept: 'application/vnd.intershop.order.v1+json' },
    });

    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.get('content-type')).toBe('application/json');
    expect(headers.get('accept')).toBe('application/vnd.intershop.order.v1+json');
  });

  it('wirft IcmError mit Status, URL und Body-Auszug bei Fehler-Responses', async () => {
    mockFetch({ message: 'kaputt' }, { status: 400 });

    const error = await client.get('baskets/current').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(IcmError);
    expect((error as IcmError).status).toBe(400);
    expect((error as IcmError).url).toContain('/baskets/current');
    expect((error as IcmError).message).toContain('kaputt');
  });

  it('macht relative ICM-Pfade absolut', () => {
    expect(client.absoluteUrl('/INTERSHOP/static/bild.jpg')).toBe('https://icm.example.com/INTERSHOP/static/bild.jpg');
    expect(client.absoluteUrl('https://cdn.example.com/bild.jpg')).toBe('https://cdn.example.com/bild.jpg');
    expect(client.absoluteUrl(undefined)).toBeUndefined();
  });
});
