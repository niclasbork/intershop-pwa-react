import { Money } from '@ish/icm-client';

import { TenantConfig } from '@/config/tenants';

export function formatPrice(money: Money | undefined, tenant: TenantConfig): string | undefined {
  if (!money) {
    return undefined;
  }

  return new Intl.NumberFormat(tenant.locale.replace('_', '-'), {
    style: 'currency',
    currency: money.currency,
  }).format(money.value);
}
