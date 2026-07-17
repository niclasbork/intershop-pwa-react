import type { Metadata } from 'next';

import { getCategoryTree } from '@ish/icm-client';
import { Header } from '@/components/header/Header';
import { ServiceWorkerRegistration } from '@/components/pwa/ServiceWorkerRegistration';
import { getSessionUser } from '@/lib/auth';
import { getCartCount } from '@/lib/cart';
import { icmClientFor } from '@/lib/icm';
import { getTenant } from '@/lib/tenant';

import './globals.scss';

export const metadata: Metadata = {
  title: 'Intershop PWA React',
  description: 'Open-source Next.js storefront for the Intershop Commerce Management REST API',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const tenant = await getTenant();
  const client = icmClientFor(tenant);
  const [categories, cartCount, user] = await Promise.all([
    getCategoryTree(client, 1),
    getCartCount(tenant),
    getSessionUser(),
  ]);

  return (
    <html lang={tenant.locale.split('_')[0]} data-theme={tenant.theme}>
      <body>
        <Header tenant={tenant} categories={categories} cartCount={cartCount} user={user} />
        <main className="container" style={{ paddingTop: '2rem', paddingBottom: '4rem' }}>
          {children}
        </main>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
