import { notFound } from 'next/navigation';

import { getTenant, hasFeature } from '@/lib/tenant';

/**
 * Demo für Feature-Gating: Diese Route existiert nur für Tenants mit dem
 * Feature "quotes" (B2B). Für alle anderen liefert sie 404 — dieselbe Route,
 * derselbe Build, unterschiedliches Verhalten pro Tenant.
 */
export default async function QuotesPage() {
  const tenant = await getTenant();

  if (!hasFeature(tenant, 'quotes')) {
    notFound();
  }

  return (
    <>
      <h1>Angebote</h1>
      <p>
        Platzhalter für das B2B-Quote-Management — sichtbar nur für Tenant <strong>{tenant.name}</strong>, weil dessen
        Config das Feature <code>quotes</code> aktiviert.
      </p>
    </>
  );
}
