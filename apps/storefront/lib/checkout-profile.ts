import { CheckoutProfile } from '@ish/copilot';

/**
 * Adressdaten aus dem Chat für das Checkout-Formular — bewusst nur im
 * sessionStorage des Browsers:
 *
 *  - kein Cookie, das bei jedem Request an Server und ICM mitwandert
 *  - weg, sobald der Tab geschlossen wird
 *  - der Server speichert die Daten nirgends; sie landen erst mit dem
 *    manuellen Absenden des Formulars im ICM
 */

const STORAGE_KEY = 'copilot:checkout-profile';

/**
 * Eigenes Event, weil das native `storage`-Event nur in *anderen* Tabs feuert.
 * Der Chat und das Kassenformular stehen in getrennten Komponenten-Bäumen —
 * so erfährt das Formular sofort davon, auch wenn es bereits offen ist.
 */
const PROFILE_EVENT = 'copilot:checkout-profile';

export function storeCheckoutProfile(profile: CheckoutProfile): void {
  if (typeof window === 'undefined') {
    return;
  }

  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  window.dispatchEvent(new CustomEvent<CheckoutProfile>(PROFILE_EVENT, { detail: profile }));
}

/**
 * Auf neu eingetroffene Adressdaten hören. Meldet bewusst nur *gesetzte*
 * Profile — das Leeren steuert das Formular selbst, sonst würde ihm beim
 * Absenden die eigene Aufräumaktion die Felder unter den Fingern wegziehen.
 */
export function subscribeToCheckoutProfile(listener: (profile: CheckoutProfile) => void): () => void {
  const handler = (event: Event) => listener((event as CustomEvent<CheckoutProfile>).detail);

  window.addEventListener(PROFILE_EVENT, handler);

  return () => window.removeEventListener(PROFILE_EVENT, handler);
}

export function readCheckoutProfile(): CheckoutProfile | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }

  const raw = window.sessionStorage.getItem(STORAGE_KEY);

  if (!raw) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(raw) as CheckoutProfile;

    return parsed.firstName && parsed.lastName && parsed.addressLine1 ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function clearCheckoutProfile(): void {
  if (typeof window === 'undefined') {
    return;
  }

  window.sessionStorage.removeItem(STORAGE_KEY);
}
