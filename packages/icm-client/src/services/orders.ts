import { IcmClient } from '../client';
import { Money } from '../types';

/**
 * Order API v1 (application/vnd.intershop.order.v1+json).
 * Referenz: order.service.ts der Intershop PWA.
 */

export interface Order {
  id: string;
  documentNumber?: string;
  creationDate?: string;
  status?: string;
  grandTotal?: Money;
}

interface IcmOrderData {
  id: string;
  documentNumber?: string;
  creationDate?: number | string;
  status?: string;
  statusCode?: string;
  totals?: { grandTotal?: { gross?: { value: number; currency: string } } };
}

const ORDER_HEADERS = {
  Accept: 'application/vnd.intershop.order.v1+json',
};

const TOKEN_HEADER = 'authentication-token';

function mapOrder(data: IcmOrderData): Order {
  return {
    id: data.id,
    documentNumber: data.documentNumber,
    creationDate: data.creationDate ? new Date(data.creationDate).toISOString() : undefined,
    status: data.status,
    grandTotal: data.totals?.grandTotal?.gross
      ? { value: data.totals.grandTotal.gross.value, currency: data.totals.grandTotal.gross.currency }
      : undefined,
  };
}

/** Bestellung aus dem Basket erzeugen — der Abschluss des Checkouts. */
export async function createOrder(client: IcmClient, apiToken: string, basketId: string): Promise<Order> {
  const { data } = await client.request<{ data: IcmOrderData }>('POST', 'orders', {
    body: { basket: basketId, termsAndConditionsAccepted: true },
    headers: { ...ORDER_HEADERS, [TOKEN_HEADER]: apiToken },
    fetchInit: { cache: 'no-store' },
  });

  return mapOrder(data.data);
}

/** Bestellungen des eingeloggten Nutzers (neueste zuerst). */
export async function getOrders(client: IcmClient, apiToken: string, limit = 10): Promise<Order[]> {
  const { data } = await client.request<{ data?: IcmOrderData[] }>('GET', 'orders', {
    params: { limit },
    headers: { ...ORDER_HEADERS, [TOKEN_HEADER]: apiToken },
    fetchInit: { cache: 'no-store' },
  });

  return (data.data ?? []).map(mapOrder);
}
