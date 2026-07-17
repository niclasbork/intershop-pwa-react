import { afterEach, describe, expect, it, vi } from 'vitest';

import { createIcmClient } from '../client';
import { getCurrentBasket } from './basket';
import { getCategoryTree } from './categories';
import { getCategoryProducts, getProduct } from './products';

function mockFetch(body: unknown, status = 200) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }))
  );
}

const client = createIcmClient({ baseUrl: 'https://icm.example.com', channel: 'test-Site' });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('categories', () => {
  it('mappt den Kategoriebaum inkl. Breadcrumb-Pfad und uniqueId', async () => {
    mockFetch({
      elements: [
        {
          id: 'Cameras',
          name: 'Kameras',
          categoryPath: [{ id: 'Cameras', name: 'Kameras' }],
          subCategories: [
            {
              id: '577',
              name: 'Camcorder',
              onlineProductsCountInSubCategories: 42,
              categoryPath: [
                { id: 'Cameras', name: 'Kameras' },
                { id: '577', name: 'Camcorder' },
              ],
            },
          ],
        },
      ],
    });

    const tree = await getCategoryTree(client, 2);

    expect(tree[0].uniqueId).toBe('Cameras');
    const sub = tree[0].subCategories[0];
    expect(sub.uniqueId).toBe('Cameras/577');
    expect(sub.productCount).toBe(42);
    expect(sub.path).toEqual([
      { id: 'Cameras', name: 'Kameras', uniqueId: 'Cameras' },
      { id: '577', name: 'Camcorder', uniqueId: 'Cameras/577' },
    ]);
  });
});

describe('products', () => {
  it('flacht das Attribut-Array ab und macht Bild-URLs absolut', async () => {
    mockFetch({
      total: 1,
      offset: 0,
      amount: 1,
      elements: [
        {
          uri: 'test-Site/rest/categories/Cameras/products/123',
          title: 'Testkamera',
          attributes: [
            { name: 'sku', type: 'String', value: '123' },
            { name: 'availability', type: 'Boolean', value: true },
            { name: 'manufacturer', type: 'String', value: 'Canon' },
            {
              name: 'salePrice',
              type: 'ResourceAttribute',
              value: { type: 'Money', value: 99.99, currency: 'EUR' },
            },
            { name: 'image', type: 'String', value: '/INTERSHOP/static/kamera.jpg' },
          ],
        },
      ],
    });

    const result = await getCategoryProducts(client, 'Cameras');
    const product = result.products[0];

    expect(product.sku).toBe('123');
    expect(product.available).toBe(true);
    expect(product.manufacturer).toBe('Canon');
    expect(product.salePrice).toEqual({ value: 99.99, currency: 'EUR' });
    expect(product.image).toBe('https://icm.example.com/INTERSHOP/static/kamera.jpg');
  });

  it('mappt Produktdetails inkl. SEO-Attributen', async () => {
    mockFetch({
      sku: '123',
      productName: 'Testkamera',
      availability: true,
      images: [{ effectiveUrl: '/INTERSHOP/static/L.jpg', typeID: 'L', viewID: 'front', primaryImage: true }],
      roundedAverageRating: '4',
      seoAttributes: { metaTitle: 'Testkamera kaufen' },
    });

    const product = await getProduct(client, '123');

    expect(product.name).toBe('Testkamera');
    expect(product.images[0].url).toBe('https://icm.example.com/INTERSHOP/static/L.jpg');
    expect(product.averageRating).toBe(4);
    expect(product.seoAttributes?.metaTitle).toBe('Testkamera kaufen');
  });
});

describe('basket', () => {
  it('löst Line-Item-Referenzen über included auf und mappt Preise', async () => {
    mockFetch({
      data: {
        id: 'basket1',
        totalProductQuantity: 2,
        lineItems: ['item1'],
        totals: { grandTotal: { gross: { value: 534.02, currency: 'USD' } } },
      },
      included: {
        lineItems: {
          item1: {
            id: 'item1',
            product: '123',
            quantity: { value: 2 },
            pricing: {
              price: { gross: { value: 531, currency: 'USD' } },
              singleBasePrice: { gross: { value: 265.5, currency: 'USD' } },
            },
          },
        },
      },
    });

    const basket = await getCurrentBasket(client, 'token');

    expect(basket?.totalQuantity).toBe(2);
    expect(basket?.grandTotal).toEqual({ value: 534.02, currency: 'USD' });
    expect(basket?.lineItems[0]).toEqual({
      id: 'item1',
      sku: '123',
      quantity: 2,
      total: { value: 531, currency: 'USD' },
      singleBasePrice: { value: 265.5, currency: 'USD' },
    });
  });

  it('liefert undefined statt Fehler, wenn kein Basket existiert (404)', async () => {
    mockFetch({}, 404);

    expect(await getCurrentBasket(client, 'token')).toBeUndefined();
  });
});
