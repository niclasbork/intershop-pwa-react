import { cookies, headers } from 'next/headers';

import {
  Basket,
  createBasket,
  createIcmClient,
  fetchAnonymousTokens,
  getCurrentBasket,
  getProduct,
  IcmClient,
} from '@ish/icm-client';

import { TenantConfig } from '@/config/tenants';

import { icmClientFor } from './icm';
import { CART_TOKEN_HEADER, serializeSession, sessionCookieName, sessionCookieOptions } from './session';

const ICM_BASE_URL = process.env.ICM_BASE_URL ?? 'https://develop.icm.intershop.de';

/**
 * Client für Basket-Operationen: niemals cachen (nutzerspezifische Daten!),
 * im Gegensatz zum Katalog-Client aus lib/icm.ts.
 */
export function basketClientFor(tenant: TenantConfig): IcmClient {
  return createIcmClient({
    baseUrl: ICM_BASE_URL,
    channel: tenant.channel,
    application: tenant.application,
    locale: tenant.locale,
    currency: tenant.currency,
    fetchInit: { cache: 'no-store' },
  });
}

/**
 * Gültiger access_token für Basket-Requests — von der Middleware pro Request
 * aufgelöst und (bei Bedarf frisch refresht) als Header durchgereicht.
 */
export async function getCartToken(_tenant: TenantConfig): Promise<string | undefined> {
  const headerList = await headers();

  return headerList.get(CART_TOKEN_HEADER) ?? undefined;
}

/**
 * Gültigen Basket-Token sicherstellen: vorhandene Session nutzen oder neue
 * anonyme Session (OAuth anonymous-Grant) + Basket anlegen und Cookie setzen.
 *
 * Nur aus Server Actions oder Route Handlers aufrufen — schreibt ggf. ein Cookie.
 */
export async function ensureCartToken(tenant: TenantConfig): Promise<string> {
  const client = basketClientFor(tenant);
  const existing = await getCartToken(tenant);

  if (existing && (await getCurrentBasket(client, existing))) {
    return existing;
  }

  const tokens = await fetchAnonymousTokens(ICM_BASE_URL, tenant.channel);
  await createBasket(client, tokens.accessToken);

  const cookieStore = await cookies();
  cookieStore.set(sessionCookieName(tenant), serializeSession(tokens), sessionCookieOptions(tokens));

  return tokens.accessToken;
}

export interface CartLineItemView {
  id: string;
  sku: string;
  quantity: number;
  name: string;
  image?: string;
  singleBasePrice?: { value: number; currency: string };
  total?: { value: number; currency: string };
}

export interface CartView {
  basket: Basket;
  items: CartLineItemView[];
}

/** Basket laden und Positionen mit Produktdaten (Name, Bild) anreichern. */
export async function getCart(tenant: TenantConfig): Promise<CartView | undefined> {
  const token = await getCartToken(tenant);

  if (!token) {
    return undefined;
  }

  const basket = await getCurrentBasket(basketClientFor(tenant), token);

  if (!basket) {
    return undefined;
  }

  const catalogClient = icmClientFor(tenant);
  const items = await Promise.all(
    basket.lineItems.map(async item => {
      try {
        const product = await getProduct(catalogClient, item.sku);
        const image = product.images.find(i => i.typeID === 'S') ?? product.images[0];

        return { ...item, name: product.name, image: image?.url };
      } catch {
        return { ...item, name: item.sku, image: undefined };
      }
    })
  );

  return { basket, items };
}

/** Anzahl Artikel für das Mini-Cart-Badge im Header; fehlertolerant. */
export async function getCartCount(tenant: TenantConfig): Promise<number> {
  try {
    const token = await getCartToken(tenant);

    if (!token) {
      return 0;
    }

    const basket = await getCurrentBasket(basketClientFor(tenant), token);

    return basket?.totalQuantity ?? 0;
  } catch {
    return 0;
  }
}
