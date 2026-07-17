'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import {
  createBasketAddress,
  createOrder,
  getCurrentBasket,
  getEligiblePaymentMethods,
  getEligibleShippingMethods,
  IcmError,
  setBasketPayment,
  updateCurrentBasket,
} from '@ish/icm-client';

import { basketClientFor, getCartToken } from '@/lib/cart';
import { getTenant } from '@/lib/tenant';

export interface CheckoutFormState {
  error?: string;
}

/**
 * Vereinfachter One-Step-Checkout:
 * Adresse anlegen → als Rechnungs- und Lieferadresse setzen → erste verfügbare
 * Versandart wählen → Zahlart (bevorzugt Rechnung) setzen → Bestellung auslösen.
 */
export async function placeOrderAction(_prev: CheckoutFormState, formData: FormData): Promise<CheckoutFormState> {
  const firstName = String(formData.get('firstName') ?? '').trim();
  const lastName = String(formData.get('lastName') ?? '').trim();
  const addressLine1 = String(formData.get('addressLine1') ?? '').trim();
  const postalCode = String(formData.get('postalCode') ?? '').trim();
  const city = String(formData.get('city') ?? '').trim();
  const countryCode = String(formData.get('countryCode') ?? 'DE');

  if (!firstName || !lastName || !addressLine1 || !postalCode || !city) {
    return { error: 'Bitte alle Adressfelder ausfüllen.' };
  }

  const tenant = await getTenant();
  const token = await getCartToken(tenant);

  if (!token) {
    return { error: 'Deine Session ist abgelaufen — bitte lege die Artikel erneut in den Warenkorb.' };
  }

  const client = basketClientFor(tenant);
  const basket = await getCurrentBasket(client, token);

  if (!basket || basket.lineItems.length === 0) {
    return { error: 'Dein Warenkorb ist leer.' };
  }

  let orderNo: string | undefined;
  let total: string | undefined;

  try {
    const address = await createBasketAddress(client, token, {
      firstName,
      lastName,
      addressLine1,
      postalCode,
      city,
      countryCode,
    });

    await updateCurrentBasket(client, token, {
      invoiceToAddress: address.id,
      commonShipToAddress: address.id,
    });

    const shippingMethods = await getEligibleShippingMethods(client, token);
    if (shippingMethods.length === 0) {
      return { error: 'Für diese Adresse ist keine Versandart verfügbar.' };
    }
    await updateCurrentBasket(client, token, { commonShippingMethod: shippingMethods[0].id });

    const paymentMethods = await getEligiblePaymentMethods(client, token);
    const payment = paymentMethods.find(m => m.id === 'ISH_INVOICE') ?? paymentMethods[0];
    if (!payment) {
      return { error: 'Keine Zahlungsart verfügbar.' };
    }
    await setBasketPayment(client, token, payment.id);

    const order = await createOrder(client, token, basket.id);
    orderNo = order.documentNumber ?? order.id;
    total = order.grandTotal ? `${order.grandTotal.value} ${order.grandTotal.currency}` : undefined;
  } catch (error) {
    console.error('Checkout fehlgeschlagen:', error instanceof IcmError ? `${error.message} @ ${error.url}` : error);

    return { error: 'Bestellung fehlgeschlagen — bitte versuche es erneut.' };
  }

  revalidatePath('/', 'layout');
  redirect(`/checkout/confirmation?order=${encodeURIComponent(orderNo)}${total ? `&total=${encodeURIComponent(total)}` : ''}`);
}
