'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import {
  createBasket,
  getCurrentBasket,
  loginWithPassword,
  logoutUser,
  mergeBaskets,
  registerPrivateCustomer,
} from '@ish/icm-client';

import { basketClientFor, getCartToken } from '@/lib/cart';
import { serializeSession, sessionCookieName, sessionCookieOptions } from '@/lib/session';
import { getTenant } from '@/lib/tenant';

const ICM_BASE_URL = process.env.ICM_BASE_URL ?? 'https://develop.icm.intershop.de';

export interface AuthFormState {
  error?: string;
}

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!email || !password) {
    return { error: 'Bitte E-Mail und Passwort eingeben.' };
  }

  const tenant = await getTenant();
  const client = basketClientFor(tenant);

  // Anonymen Basket VOR dem Login sichern, um ihn danach zu mergen
  const anonToken = await getCartToken(tenant);
  const anonBasket = anonToken ? await getCurrentBasket(client, anonToken) : undefined;

  let tokens;
  try {
    tokens = await loginWithPassword(ICM_BASE_URL, tenant.channel, email, password);
  } catch {
    return { error: 'Login fehlgeschlagen — bitte prüfe E-Mail und Passwort.' };
  }

  // Anonymen Warenkorb in den User-Warenkorb übernehmen
  if (anonToken && anonBasket && anonBasket.lineItems.length > 0) {
    try {
      const userBasket = (await getCurrentBasket(client, tokens.accessToken)) ?? (await createBasket(client, tokens.accessToken));
      if (userBasket.id !== anonBasket.id) {
        await mergeBaskets(client, tokens.accessToken, userBasket.id, anonBasket.id, anonToken);
      }
    } catch {
      // Merge ist Komfort, kein Muss — Login nicht daran scheitern lassen
    }
  }

  const cookieStore = await cookies();
  const session = { ...tokens, user: email };
  cookieStore.set(sessionCookieName(tenant), serializeSession(session), sessionCookieOptions(session));

  revalidatePath('/', 'layout');
  redirect('/account');
}

export async function registerAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const firstName = String(formData.get('firstName') ?? '').trim();
  const lastName = String(formData.get('lastName') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const addressLine1 = String(formData.get('addressLine1') ?? '').trim();
  const postalCode = String(formData.get('postalCode') ?? '').trim();
  const city = String(formData.get('city') ?? '').trim();
  const countryCode = String(formData.get('countryCode') ?? 'DE');

  if (!firstName || !lastName || !email || !password || !addressLine1 || !postalCode || !city) {
    return { error: 'Bitte alle Felder ausfüllen.' };
  }

  const tenant = await getTenant();

  try {
    await registerPrivateCustomer(basketClientFor(tenant), {
      firstName,
      lastName,
      email,
      password,
      preferredLanguage: tenant.locale,
      address: { firstName, lastName, addressLine1, postalCode, city, countryCode },
      // Demo-Server nutzt ReCaptcha-Test-Keys; bei eigener ICM-Instanz echtes Captcha-Token übergeben
      captcha: { token: 'null', action: 'register_user' },
    });
  } catch {
    return { error: 'Registrierung fehlgeschlagen — existiert die E-Mail-Adresse bereits?' };
  }

  // Direkt einloggen (inkl. Basket-Merge) über die Login-Action
  return loginAction({}, formData);
}

export async function logoutAction(): Promise<void> {
  const tenant = await getTenant();
  const token = await getCartToken(tenant);

  if (token) {
    try {
      await logoutUser(basketClientFor(tenant), token);
    } catch {
      // Token ggf. schon abgelaufen — Cookie trotzdem löschen
    }
  }

  const cookieStore = await cookies();
  cookieStore.delete(sessionCookieName(tenant));

  revalidatePath('/', 'layout');
  redirect('/');
}
