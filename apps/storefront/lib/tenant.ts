import { headers } from 'next/headers';

import { DEFAULT_TENANT_ID, Feature, TenantConfig, tenants } from '@/config/tenants';

/** Aktuellen Tenant in Server Components/Pages auflösen (gesetzt von der Middleware). */
export async function getTenant(): Promise<TenantConfig> {
  const headerList = await headers();
  const tenantId = headerList.get('x-tenant') ?? DEFAULT_TENANT_ID;

  return tenants[tenantId] ?? tenants[DEFAULT_TENANT_ID];
}

export function hasFeature(tenant: TenantConfig, feature: Feature): boolean {
  return tenant.features.includes(feature);
}
