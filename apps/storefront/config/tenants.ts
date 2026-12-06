/**
 * Zentrale Tenant-Konfiguration: Ein Tenant = ein Land/Shop/eine Domain.
 * Ein neuer Tenant ist ein Eintrag hier — kein neuer Build, kein neues Deployment.
 *
 * Die drei Stellschrauben pro Tenant:
 *  - theme:    nur Optik (CSS-Variablen, siehe app/themes.scss)
 *  - features: welche Module/Routen es gibt
 *  - channel:  welche Daten aus dem ICM kommen (Sortiment, Preise, Sprache)
 */

export type Feature = 'quotes' | 'wishlist' | 'ratings' | 'copilot';

export interface TenantConfig {
  id: string;
  name: string;
  /** Hostnames, die auf diesen Tenant auflösen (ohne Port) */
  domains: string[];
  theme: 'inspired' | 'business';
  channel: string;
  application: string;
  locale: string;
  currency: string;
  features: Feature[];
}

export const tenants: Record<string, TenantConfig> = {
  b2c: {
    id: 'b2c',
    name: 'inTRONICS',
    domains: ['localhost', '127.0.0.1', 'b2c.localhost'],
    theme: 'inspired',
    channel: 'inSPIRED-inTRONICS-Site',
    application: 'rest',
    locale: 'en_US',
    currency: 'USD',
    features: ['wishlist', 'ratings', 'copilot'],
  },
  b2b: {
    id: 'b2b',
    name: 'inTRONICS Business',
    domains: ['b2b.localhost'],
    theme: 'business',
    channel: 'inSPIRED-inTRONICS_Business-Site',
    application: 'rest',
    locale: 'en_US',
    currency: 'USD',
    features: ['quotes', 'ratings', 'copilot'],
  },
};

export const DEFAULT_TENANT_ID = process.env.DEFAULT_TENANT ?? 'b2c';

export function resolveTenantByHost(host: string | null | undefined): TenantConfig {
  const hostname = host?.split(':')[0]?.toLowerCase();
  const match = hostname && Object.values(tenants).find(tenant => tenant.domains.includes(hostname));

  return match || tenants[DEFAULT_TENANT_ID] || tenants.b2c;
}
