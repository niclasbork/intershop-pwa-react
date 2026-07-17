'use client';

import { useActionState } from 'react';

import { CheckoutFormState, placeOrderAction } from '@/app/actions/checkout';

import styles from '@/components/auth/AuthForm.module.scss';

export function CheckoutForm() {
  const [state, formAction, pending] = useActionState<CheckoutFormState, FormData>(placeOrderAction, {});

  return (
    <form action={formAction} className={styles.form}>
      <h2 style={{ margin: 0 }}>Lieferadresse</h2>

      {state.error && <p className={styles.error}>{state.error}</p>}

      <div className={styles.row}>
        <label className={styles.field}>
          Vorname
          <input type="text" name="firstName" autoComplete="given-name" required />
        </label>
        <label className={styles.field}>
          Nachname
          <input type="text" name="lastName" autoComplete="family-name" required />
        </label>
      </div>

      <label className={styles.field}>
        Straße und Hausnummer
        <input type="text" name="addressLine1" autoComplete="street-address" required />
      </label>

      <div className={styles.row}>
        <label className={styles.field}>
          PLZ
          <input type="text" name="postalCode" autoComplete="postal-code" required />
        </label>
        <label className={styles.field}>
          Stadt
          <input type="text" name="city" autoComplete="address-level2" required />
        </label>
      </div>

      <label className={styles.field}>
        Land
        <select name="countryCode" defaultValue="DE">
          <option value="DE">Deutschland</option>
          <option value="AT">Österreich</option>
          <option value="US">USA</option>
        </select>
      </label>

      <p className={styles.hint}>
        Versand: günstigste verfügbare Versandart · Zahlung: Rechnung. Mit Klick auf „Jetzt kaufen“ gibst du eine
        Testbestellung auf dem Demo-System auf.
      </p>

      <button type="submit" className={styles.submit} disabled={pending}>
        {pending ? 'Bestellung wird ausgelöst …' : 'Jetzt kaufen'}
      </button>
    </form>
  );
}
