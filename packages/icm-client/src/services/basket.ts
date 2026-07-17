import { IcmClient, IcmError } from '../client';
import { Money } from '../types';

/**
 * Basket API v1 (application/vnd.intershop.basket.v1+json).
 * Referenz: basket.service.ts und basket-items.service.ts der Intershop PWA.
 *
 * Anonyme Nutzer: createBasket() liefert einen apiToken (Response-Header
 * "authentication-token"), der bei allen weiteren Basket-Requests mitgeschickt wird.
 */

export interface BasketLineItem {
  id: string;
  sku: string;
  quantity: number;
  /** Gesamtpreis der Position (brutto) */
  total?: Money;
  /** Einzelpreis (brutto) */
  singleBasePrice?: Money;
}

export interface Basket {
  id: string;
  totalQuantity: number;
  lineItems: BasketLineItem[];
  itemTotal?: Money;
  shippingTotal?: Money;
  grandTotal?: Money;
}

/* ---- Rohformate der Basket API v1 (intern) ---- */

interface IcmGrossPrice {
  gross?: { value: number; currency: string };
}

interface IcmLineItemData {
  id: string;
  product: string;
  quantity: { value: number };
  pricing?: {
    price?: IcmGrossPrice;
    singleBasePrice?: IcmGrossPrice;
  };
}

interface IcmBasketData {
  id: string;
  totalProductQuantity?: number;
  lineItems?: string[];
  totals?: {
    itemTotal?: IcmGrossPrice;
    shippingTotal?: IcmGrossPrice;
    grandTotal?: IcmGrossPrice;
  };
}

interface IcmBasketResponse {
  data: IcmBasketData;
  included?: {
    lineItems?: Record<string, IcmLineItemData>;
  };
}

const BASKET_HEADERS = {
  Accept: 'application/vnd.intershop.basket.v1+json',
};

const TOKEN_HEADER = 'authentication-token';

function authHeaders(apiToken: string): Record<string, string> {
  return { ...BASKET_HEADERS, [TOKEN_HEADER]: apiToken };
}

const BASKET_INCLUDES = 'lineItems';

function mapMoney(price: IcmGrossPrice | undefined): Money | undefined {
  return price?.gross ? { value: price.gross.value, currency: price.gross.currency } : undefined;
}

function mapBasket(response: IcmBasketResponse): Basket {
  const { data, included } = response;
  const lineItems = (data.lineItems ?? [])
    .map(id => included?.lineItems?.[id])
    .filter((item): item is IcmLineItemData => !!item)
    .map(item => ({
      id: item.id,
      sku: item.product,
      quantity: item.quantity.value,
      total: mapMoney(item.pricing?.price),
      singleBasePrice: mapMoney(item.pricing?.singleBasePrice),
    }));

  return {
    id: data.id,
    totalQuantity: data.totalProductQuantity ?? 0,
    lineItems,
    itemTotal: mapMoney(data.totals?.itemTotal),
    shippingTotal: mapMoney(data.totals?.shippingTotal),
    grandTotal: mapMoney(data.totals?.grandTotal),
  };
}

/** Neuen Basket für die Session des Tokens anlegen (Token via fetchAnonymousTokens holen). */
export async function createBasket(client: IcmClient, apiToken: string): Promise<Basket> {
  const { data } = await client.request<IcmBasketResponse>('POST', 'baskets', {
    body: {},
    headers: authHeaders(apiToken),
    fetchInit: { cache: 'no-store' },
  });

  return mapBasket(data);
}

/** Aktuellen Basket laden; undefined, wenn keiner existiert oder der Token abgelaufen ist. */
export async function getCurrentBasket(client: IcmClient, apiToken: string): Promise<Basket | undefined> {
  try {
    const { data } = await client.request<IcmBasketResponse>('GET', 'baskets/current', {
      params: { include: BASKET_INCLUDES },
      headers: authHeaders(apiToken),
      fetchInit: { cache: 'no-store' },
    });

    return mapBasket(data);
  } catch (error) {
    if (error instanceof IcmError && [401, 404, 410].includes(error.status)) {
      return undefined;
    }
    throw error;
  }
}

/** Produkte in den aktuellen Basket legen. */
export async function addItemsToBasket(
  client: IcmClient,
  apiToken: string,
  items: { sku: string; quantity: number }[]
): Promise<void> {
  await client.request('POST', 'baskets/current/items', {
    body: items.map(item => ({ product: item.sku, quantity: { value: item.quantity } })),
    headers: authHeaders(apiToken),
    fetchInit: { cache: 'no-store' },
  });
}

/** Menge einer Basket-Position ändern. */
export async function updateBasketItem(
  client: IcmClient,
  apiToken: string,
  itemId: string,
  quantity: number
): Promise<void> {
  await client.request('PATCH', `baskets/current/items/${encodeURIComponent(itemId)}`, {
    body: { quantity: { value: quantity } },
    headers: authHeaders(apiToken),
    fetchInit: { cache: 'no-store' },
  });
}

/** Basket-Position entfernen. */
export async function removeBasketItem(client: IcmClient, apiToken: string, itemId: string): Promise<void> {
  await client.request('DELETE', `baskets/current/items/${encodeURIComponent(itemId)}`, {
    headers: authHeaders(apiToken),
    fetchInit: { cache: 'no-store' },
  });
}

/**
 * Anonymen Basket in den Basket des eingeloggten Nutzers mergen (nach Login).
 * Referenz: basket.service.ts#mergeBasket der Intershop PWA.
 */
export async function mergeBaskets(
  client: IcmClient,
  userToken: string,
  targetBasketId: string,
  sourceBasketId: string,
  sourceToken: string
): Promise<void> {
  await client.request('POST', `baskets/${encodeURIComponent(targetBasketId)}/merges`, {
    body: { sourceBasket: sourceBasketId, sourceAuthenticationToken: sourceToken },
    headers: authHeaders(userToken),
    fetchInit: { cache: 'no-store' },
  });
}

/* ---- Checkout ---- */

export interface BasketAddress {
  id?: string;
  firstName: string;
  lastName: string;
  addressLine1: string;
  postalCode: string;
  city: string;
  countryCode: string;
  mainDivisionCode?: string;
}

export interface ShippingMethod {
  id: string;
  name: string;
  shippingCosts?: Money;
}

export interface PaymentMethod {
  id: string;
  displayName?: string;
}

/** Adresse am Basket anlegen; liefert die Adresse mit ihrer ID zurück. */
export async function createBasketAddress(
  client: IcmClient,
  apiToken: string,
  address: BasketAddress
): Promise<BasketAddress> {
  const { data } = await client.request<{ data: BasketAddress }>('POST', 'baskets/current/addresses', {
    body: { ...address, mainDivision: address.mainDivisionCode },
    headers: authHeaders(apiToken),
    fetchInit: { cache: 'no-store' },
  });

  return data.data;
}

/** Basket-Felder ändern (z.B. invoiceToAddress, commonShipToAddress, commonShippingMethod). */
export async function updateCurrentBasket(
  client: IcmClient,
  apiToken: string,
  body: Record<string, unknown>
): Promise<void> {
  await client.request('PATCH', 'baskets/current', {
    body,
    headers: authHeaders(apiToken),
    fetchInit: { cache: 'no-store' },
  });
}

export async function getEligibleShippingMethods(client: IcmClient, apiToken: string): Promise<ShippingMethod[]> {
  const { data } = await client.request<{
    data?: { id: string; name: string; shippingCosts?: IcmGrossPrice }[];
  }>('GET', 'baskets/current/eligible-shipping-methods', {
    headers: authHeaders(apiToken),
    fetchInit: { cache: 'no-store' },
  });

  return (data.data ?? []).map(method => ({
    id: method.id,
    name: method.name,
    shippingCosts: mapMoney(method.shippingCosts),
  }));
}

export async function getEligiblePaymentMethods(client: IcmClient, apiToken: string): Promise<PaymentMethod[]> {
  const { data } = await client.request<{ data?: { id: string; displayName?: string }[] }>(
    'GET',
    'baskets/current/eligible-payment-methods',
    {
      headers: authHeaders(apiToken),
      fetchInit: { cache: 'no-store' },
    }
  );

  return data.data ?? [];
}

/** Zahlungsmethode ohne Instrument-Parameter setzen (z.B. ISH_INVOICE = Rechnung). */
export async function setBasketPayment(client: IcmClient, apiToken: string, paymentInstrument: string): Promise<void> {
  await client.request('PUT', 'baskets/current/payments/open-tender', {
    body: { paymentInstrument },
    headers: authHeaders(apiToken),
    fetchInit: { cache: 'no-store' },
  });
}
