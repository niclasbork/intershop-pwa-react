'use client';

import { useActionState, useEffect, useState } from 'react';

import { CheckoutProfile } from '@ish/copilot';

import { CheckoutFormState, placeOrderAction } from '@/app/actions/checkout';
import { clearCheckoutProfile, readCheckoutProfile, subscribeToCheckoutProfile } from '@/lib/checkout-profile';

import styles from '@/components/auth/AuthForm.module.scss';

const COUNTRIES = [
  { code: 'DE', label: 'Deutschland' },
  { code: 'AT', label: 'Österreich' },
  { code: 'US', label: 'USA' },
];

const EMPTY = {
  firstName: '',
  lastName: '',
  addressLine1: '',
  postalCode: '',
  city: '',
  countryCode: 'DE',
};

export function CheckoutForm() {
  const [state, formAction, pending] = useActionState<CheckoutFormState, FormData>(placeOrderAction, {});
  const [values, setValues] = useState(EMPTY);
  const [prefilled, setPrefilled] = useState(false);

  // Hat der Einkaufsassistent Adressdaten hinterlegt, stehen sie schon im
  // Formular. Abgeschickt wird trotzdem nur, was der Nutzer selbst bestätigt.
  useEffect(() => {
    const apply = (profile: CheckoutProfile) => {
      // Nur Länder, die das Formular auch anbietet — sonst bleibt die Auswahl leer.
      const countryCode = COUNTRIES.some(country => country.code === profile.countryCode)
        ? profile.countryCode
        : EMPTY.countryCode;

      setValues({ ...EMPTY, ...profile, countryCode });
      setPrefilled(true);
    };

    // Beim Öffnen der Seite: was schon hinterlegt ist.
    const stored = readCheckoutProfile();
    if (stored) {
      apply(stored);
    }

    // Und danach: was der Assistent nachreicht, während die Seite offen ist.
    return subscribeToCheckoutProfile(apply);
  }, []);

  function update(field: keyof typeof EMPTY) {
    return (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setValues(current => ({ ...current, [field]: event.target.value }));
  }

  function reset() {
    clearCheckoutProfile();
    setValues(EMPTY);
    setPrefilled(false);
  }

  return (
    <form action={formAction} onSubmit={() => clearCheckoutProfile()} className={styles.form}>
      <h2 style={{ margin: 0 }}>Lieferadresse</h2>

      {state.error && <p className={styles.error}>{state.error}</p>}

      {prefilled && (
        <p className={styles.hint}>
          Vom Einkaufsassistenten vorausgefüllt — bitte prüfen.{' '}
          <button type="button" onClick={reset} className={styles.linkButton}>
            Felder leeren
          </button>
        </p>
      )}

      <div className={styles.row}>
        <label className={styles.field}>
          Vorname
          <input
            type="text"
            name="firstName"
            autoComplete="given-name"
            required
            value={values.firstName}
            onChange={update('firstName')}
          />
        </label>
        <label className={styles.field}>
          Nachname
          <input
            type="text"
            name="lastName"
            autoComplete="family-name"
            required
            value={values.lastName}
            onChange={update('lastName')}
          />
        </label>
      </div>

      <label className={styles.field}>
        Straße und Hausnummer
        <input
          type="text"
          name="addressLine1"
          autoComplete="street-address"
          required
          value={values.addressLine1}
          onChange={update('addressLine1')}
        />
      </label>

      <div className={styles.row}>
        <label className={styles.field}>
          PLZ
          <input
            type="text"
            name="postalCode"
            autoComplete="postal-code"
            required
            value={values.postalCode}
            onChange={update('postalCode')}
          />
        </label>
        <label className={styles.field}>
          Stadt
          <input
            type="text"
            name="city"
            autoComplete="address-level2"
            required
            value={values.city}
            onChange={update('city')}
          />
        </label>
      </div>

      <label className={styles.field}>
        Land
        <select name="countryCode" value={values.countryCode} onChange={update('countryCode')}>
          {COUNTRIES.map(country => (
            <option key={country.code} value={country.code}>
              {country.label}
            </option>
          ))}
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
