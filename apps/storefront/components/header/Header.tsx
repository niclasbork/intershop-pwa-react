import Link from 'next/link';

import { Category } from '@ish/icm-client';
import { TenantConfig } from '@/config/tenants';
import { hasFeature } from '@/lib/tenant';

import { SearchBox } from './SearchBox';
import styles from './Header.module.scss';

interface HeaderProps {
  tenant: TenantConfig;
  categories: Category[];
  cartCount: number;
  user?: string;
}

export function Header({ tenant, categories, cartCount, user }: HeaderProps) {
  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <Link href="/" className={styles.logo}>
          {tenant.name}
        </Link>

        <nav className={styles.nav} aria-label="Hauptnavigation">
          {categories.map(category => (
            <Link key={category.uniqueId} href={`/category/${category.uniqueId}`} className={styles.navLink}>
              {category.name}
            </Link>
          ))}

          {hasFeature(tenant, 'quotes') && (
            <Link href="/quotes" className={`${styles.navLink} ${styles.featureLink}`}>
              Angebote
            </Link>
          )}
        </nav>

        <SearchBox />

        <Link href={user ? '/account' : '/login'} className={styles.accountLink}>
          {user ? '👤 Mein Konto' : 'Anmelden'}
        </Link>

        <Link href="/cart" className={styles.cartLink} aria-label={`Warenkorb, ${cartCount} Artikel`}>
          🛒{cartCount > 0 && <span className={styles.cartCount}>{cartCount}</span>}
        </Link>

        <span className={styles.tenantBadge}>
          {tenant.id.toUpperCase()} · {tenant.currency}
        </span>
      </div>
    </header>
  );
}
