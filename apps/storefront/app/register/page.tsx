import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { RegisterForm } from '@/components/auth/RegisterForm';
import { getSessionUser } from '@/lib/auth';

export const metadata: Metadata = { title: 'Registrieren', robots: { index: false } };

export default async function RegisterPage() {
  if (await getSessionUser()) {
    redirect('/account');
  }

  return <RegisterForm />;
}
