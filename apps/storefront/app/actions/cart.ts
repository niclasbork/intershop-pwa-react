'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import {
  addItemsToBasket,
  createBasket,
  fetchAnonymousTokens,
  getCurrentBasket,
  IcmError,
  removeBasketItem,
  updateBasketItem,
} from '@ish/icm-client';

import { basketClientFor, getCartToken } from '@/lib/cart';
import { serializeSession, sessionCookieName, sessionCookieOptions } from '@/lib/session';
import { getTenant } from '@/lib/tenant';

const ICM_BASE_URL = process.env.ICM_BASE_URL ?? 'https://develop.icm.intershop.de';

/**
 * Gültigen Basket-Token sicherstellen: vorhandene Session nutzen oder neue
 * anonyme Session (OAuth anonymous-Grant) + Basket anlegen und Cookie setzen.
 */
async function ensureCartToken(): Promise<string> {
  const tenant = await getTenant();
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

export async function addToCart(formData: FormData): Promise<void> {
  const sku = String(formData.get('sku') ?? '');
  const quantity = Math.max(1, Number(formData.get('quantity')) || 1);

  if (!sku) {
    return;
  }

  const tenant = await getTenant();
  const token = await ensureCartToken();

  await addItemsToBasket(basketClientFor(tenant), token, [{ sku, quantity }]);

  revalidatePath('/', 'layout');
  redirect('/cart');
}

export async function updateCartItem(formData: FormData): Promise<void> {
  const itemId = String(formData.get('itemId') ?? '');
  const quantity = Number(formData.get('quantity'));

  const tenant = await getTenant();
  const token = await getCartToken(tenant);

  if (!itemId || !token || Number.isNaN(quantity)) {
    return;
  }

  const client = basketClientFor(tenant);

  try {
    if (quantity <= 0) {
      await removeBasketItem(client, token, itemId);
    } else {
      await updateBasketItem(client, token, itemId, quantity);
    }
  } catch (error) {
    // Position existiert nicht mehr (z.B. Doppelklick auf Entfernen) — Seite einfach neu laden
    if (!(error instanceof IcmError && error.status === 404)) {
      throw error;
    }
  }

  revalidatePath('/', 'layout');
}

export async function removeCartItem(formData: FormData): Promise<void> {
  const itemId = String(formData.get('itemId') ?? '');

  const tenant = await getTenant();
  const token = await getCartToken(tenant);

  if (!itemId || !token) {
    return;
  }

  try {
    await removeBasketItem(basketClientFor(tenant), token, itemId);
  } catch (error) {
    if (!(error instanceof IcmError && error.status === 404)) {
      throw error;
    }
  }

  revalidatePath('/', 'layout');
}
