import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { LoginForm } from '@/components/auth/LoginForm';
import { getSessionUser } from '@/lib/auth';

export const metadata: Metadata = { title: 'Anmelden', robots: { index: false } };

export default async function LoginPage() {
  if (await getSessionUser()) {
    redirect('/account');
  }

  return <LoginForm />;
}
