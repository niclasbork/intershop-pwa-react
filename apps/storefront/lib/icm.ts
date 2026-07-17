import { createIcmClient, IcmClient } from '@ish/icm-client';

import { TenantConfig } from '@/config/tenants';

const ICM_BASE_URL = process.env.ICM_BASE_URL ?? 'https://develop.icm.intershop.de';

/**
 * ICM-Client für den aktuellen Tenant. Tenant-abhängige Responses werden
 * über den Next.js Data Cache 5 Minuten geteilt (Cache-Key enthält die
 * volle URL inkl. Channel — Tenants können sich also nie in die Quere kommen).
 */
export function icmClientFor(tenant: TenantConfig): IcmClient {
  return createIcmClient({
    baseUrl: ICM_BASE_URL,
    channel: tenant.channel,
    application: tenant.application,
    locale: tenant.locale,
    currency: tenant.currency,
    fetchInit: { next: { revalidate: 300 } } as RequestInit,
  });
}
