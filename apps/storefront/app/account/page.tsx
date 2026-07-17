import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { getCurrentCustomer, getOrders } from '@ish/icm-client';
import { logoutAction } from '@/app/actions/auth';
import { getSessionUser } from '@/lib/auth';
import { basketClientFor, getCartToken } from '@/lib/cart';
import { formatPrice } from '@/lib/format';
import { getTenant } from '@/lib/tenant';

import styles from './page.module.scss';

export const metadata: Metadata = { title: 'Mein Konto', robots: { index: false } };

export default async function AccountPage() {
  const user = await getSessionUser();

  if (!user) {
    redirect('/login');
  }

  const tenant = await getTenant();
  const token = await getCartToken(tenant);

  if (!token) {
    redirect('/login');
  }

  const client = basketClientFor(tenant);
  const [customer, orders] = await Promise.all([
    getCurrentCustomer(client, token).catch(() => undefined),
    getOrders(client, token, 20).catch(() => []),
  ]);

  return (
    <>
      <div className={styles.header}>
        <h1 className={styles.title}>Mein Konto</h1>
        <form action={logoutAction}>
          <button type="submit" className={styles.logout}>
            Abmelden
          </button>
        </form>
      </div>

      <section className={styles.section}>
        <h2>Profil</h2>
        <p>
          {customer?.firstName} {customer?.lastName}
          <br />
          <span className={styles.muted}>{customer?.email ?? user}</span>
        </p>
      </section>

      <section className={styles.section}>
        <h2>Bestellungen</h2>
        {orders.length === 0 ? (
          <p className={styles.muted}>Noch keine Bestellungen.</p>
        ) : (
          <table className={styles.orders}>
            <thead>
              <tr>
                <th>Bestellnr.</th>
                <th>Datum</th>
                <th>Status</th>
                <th className={styles.right}>Summe</th>
              </tr>
            </thead>
            <tbody>
              {orders.map(order => (
                <tr key={order.id}>
                  <td>{order.documentNumber ?? order.id}</td>
                  <td>
                    {order.creationDate
                      ? new Date(order.creationDate).toLocaleDateString(tenant.locale.replace('_', '-'))
                      : '—'}
                  </td>
                  <td>{order.status ?? '—'}</td>
                  <td className={styles.right}>{formatPrice(order.grandTotal, tenant) ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
