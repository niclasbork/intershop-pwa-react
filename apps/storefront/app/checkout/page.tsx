import type { Metadata } from 'next';
import Link from 'next/link';

import { CheckoutForm } from '@/components/checkout/CheckoutForm';
import { getCart } from '@/lib/cart';
import { formatPrice } from '@/lib/format';
import { getTenant } from '@/lib/tenant';

import styles from './page.module.scss';

export const metadata: Metadata = { title: 'Kasse', robots: { index: false } };

export default async function CheckoutPage() {
  const tenant = await getTenant();
  const cart = await getCart(tenant);

  if (!cart || cart.items.length === 0) {
    return (
      <div className={styles.empty}>
        <h1>Dein Warenkorb ist leer</h1>
        <Link href="/">Weiter einkaufen</Link>
      </div>
    );
  }

  return (
    <>
      <h1 className={styles.title}>Kasse</h1>

      <div className={styles.layout}>
        <CheckoutForm />

        <aside className={styles.summary}>
          <h2>Bestellübersicht</h2>
          <ul className={styles.items}>
            {cart.items.map(item => (
              <li key={item.id}>
                <span>
                  {item.quantity} × {item.name}
                </span>
                <span>{formatPrice(item.total, tenant)}</span>
              </li>
            ))}
          </ul>
          <p className={styles.total}>
            <span>Gesamt (inkl. Versand)</span>
            <strong>{formatPrice(cart.basket.grandTotal, tenant)}</strong>
          </p>
        </aside>
      </div>
    </>
  );
}
