'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { addItemsToBasket, IcmError, removeBasketItem, updateBasketItem } from '@ish/icm-client';

import { basketClientFor, ensureCartToken, getCartToken } from '@/lib/cart';
import { getTenant } from '@/lib/tenant';

export async function addToCart(formData: FormData): Promise<void> {
  const sku = String(formData.get('sku') ?? '');
  const quantity = Math.max(1, Number(formData.get('quantity')) || 1);

  if (!sku) {
    return;
  }

  const tenant = await getTenant();
  const token = await ensureCartToken(tenant);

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
