import { IcmClient } from '../client';

/**
 * Registrierung und Kundendaten.
 * Referenz: user.service.ts der Intershop PWA.
 */

export interface RegistrationAddress {
  firstName: string;
  lastName: string;
  addressLine1: string;
  postalCode: string;
  city: string;
  countryCode: string;
  mainDivisionCode?: string;
}

export interface PrivateCustomerRegistration {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  address: RegistrationAddress;
  preferredLanguage?: string;
  /**
   * Captcha-Nachweis, wenn der Channel ihn für Registrierungen verlangt.
   * Der Demo-Server nutzt ReCaptcha-Test-Keys — dort genügt token "null".
   */
  captcha?: { token: string; action: string };
}

export interface Customer {
  customerNo?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  companyName?: string;
}

const TOKEN_HEADER = 'authentication-token';

/** Privatkunden registrieren (B2C). Löst keinen Login aus — danach loginWithPassword aufrufen. */
export async function registerPrivateCustomer(client: IcmClient, data: PrivateCustomerRegistration): Promise<void> {
  const headers: Record<string, string> = {};
  if (data.captcha) {
    headers.Authorization = `CAPTCHA recaptcha_token=${data.captcha.token} action=${data.captcha.action}`;
  }

  await client.request('POST', 'privatecustomers', {
    headers,
    fetchInit: { cache: 'no-store' },
    body: {
      type: 'PrivateCustomer',
      customerNo: crypto.randomUUID(),
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      preferredLanguage: data.preferredLanguage ?? client.config.locale,
      address: { ...data.address, mainDivision: data.address.mainDivisionCode },
      credentials: { login: data.email, password: data.password },
    },
  });
}

/** Daten des eingeloggten Kunden. */
export async function getCurrentCustomer(client: IcmClient, apiToken: string): Promise<Customer> {
  const { data } = await client.request<{
    customerNo?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    companyName?: string;
    customerType?: string;
  }>('GET', 'customers/-', {
    headers: { [TOKEN_HEADER]: apiToken },
    fetchInit: { cache: 'no-store' },
  });

  if (data.customerType === 'PRIVATE') {
    const { data: privateData } = await client.request<Customer>('GET', 'privatecustomers/-', {
      headers: { [TOKEN_HEADER]: apiToken },
      fetchInit: { cache: 'no-store' },
    });

    return { ...privateData, customerNo: data.customerNo };
  }

  return data;
}

/** Server-seitigen Logout auslösen (invalidiert die Tokens im ICM). */
export async function logoutUser(client: IcmClient, apiToken: string): Promise<void> {
  await client.request('PUT', 'token/logout', {
    headers: { [TOKEN_HEADER]: apiToken },
    fetchInit: { cache: 'no-store' },
  });
}
