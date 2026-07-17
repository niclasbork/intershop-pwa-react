'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import { AuthFormState, loginAction } from '@/app/actions/auth';

import styles from './AuthForm.module.scss';

export function LoginForm() {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(loginAction, {});

  return (
    <form action={formAction} className={styles.form}>
      <h1 className={styles.title}>Anmelden</h1>

      {state.error && <p className={styles.error}>{state.error}</p>}

      <label className={styles.field}>
        E-Mail
        <input type="email" name="email" autoComplete="email" required />
      </label>

      <label className={styles.field}>
        Passwort
        <input type="password" name="password" autoComplete="current-password" required />
      </label>

      <button type="submit" className={styles.submit} disabled={pending}>
        {pending ? 'Anmelden …' : 'Anmelden'}
      </button>

      <p className={styles.hint}>
        Noch kein Konto? <Link href="/register">Jetzt registrieren</Link>
      </p>
    </form>
  );
}
