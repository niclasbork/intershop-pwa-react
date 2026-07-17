'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import { AuthFormState, registerAction } from '@/app/actions/auth';

import styles from './AuthForm.module.scss';

export function RegisterForm() {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(registerAction, {});

  return (
    <form action={formAction} className={styles.form}>
      <h1 className={styles.title}>Konto erstellen</h1>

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
        E-Mail
        <input type="email" name="email" autoComplete="email" required />
      </label>

      <label className={styles.field}>
        Passwort (min. 7 Zeichen, mit Ziffer)
        <input type="password" name="password" autoComplete="new-password" required minLength={7} />
      </label>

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

      <button type="submit" className={styles.submit} disabled={pending}>
        {pending ? 'Wird erstellt …' : 'Konto erstellen'}
      </button>

      <p className={styles.hint}>
        Schon registriert? <Link href="/login">Zum Login</Link>
      </p>
    </form>
  );
}
