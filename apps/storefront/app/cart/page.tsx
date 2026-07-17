import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import { removeCartItem, updateCartItem } from '@/app/actions/cart';
import { formatPrice } from '@/lib/format';
import { getCart } from '@/lib/cart';
import { getTenant } from '@/lib/tenant';

import styles from './page.module.scss';

export const metadata: Metadata = { title: 'Warenkorb', robots: { index: false } };

export default async function CartPage() {
  const tenant = await getTenant();
  const cart = await getCart(tenant);

  if (!cart || cart.items.length === 0) {
    return (
      <div className={styles.empty}>
        <h1>Dein Warenkorb ist leer</h1>
        <Link href="/" className={styles.continueLink}>
          Weiter einkaufen
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className={styles.title}>Warenkorb</h1>

      <div className={styles.layout}>
        <ul className={styles.items}>
          {cart.items.map(item => (
            <li key={item.id} className={styles.item}>
              <Link href={`/product/${item.sku}`} className={styles.itemImage}>
                {item.image ? (
                  <Image src={item.image} alt={item.name} width={80} height={80} />
                ) : (
                  <span className={styles.noImage}>—</span>
                )}
              </Link>

              <div className={styles.itemInfo}>
                <Link href={`/product/${item.sku}`} className={styles.itemName}>
                  {item.name}
                </Link>
                <span className={styles.itemSku}>Art.-Nr. {item.sku}</span>
                <span className={styles.itemSingle}>{formatPrice(item.singleBasePrice, tenant)} / Stück</span>
              </div>

              <form action={updateCartItem} className={styles.quantityForm}>
                <input type="hidden" name="itemId" value={item.id} />
                <label>
                  Menge
                  <input
                    type="number"
                    name="quantity"
                    defaultValue={item.quantity}
                    min={0}
                    max={999}
                    className={styles.quantityInput}
                  />
                </label>
                <button type="submit" className={styles.updateButton}>
                  Aktualisieren
                </button>
              </form>

              <span className={styles.itemTotal}>{formatPrice(item.total, tenant)}</span>

              <form action={removeCartItem}>
                <input type="hidden" name="itemId" value={item.id} />
                <button type="submit" className={styles.removeButton} aria-label={`${item.name} entfernen`}>
                  ✕
                </button>
              </form>
            </li>
          ))}
        </ul>

        <aside className={styles.summary}>
          <h2>Zusammenfassung</h2>
          <dl>
            <div className={styles.summaryRow}>
              <dt>Zwischensumme</dt>
              <dd>{formatPrice(cart.basket.itemTotal, tenant)}</dd>
            </div>
            {cart.basket.shippingTotal && (
              <div className={styles.summaryRow}>
                <dt>Versand</dt>
                <dd>{formatPrice(cart.basket.shippingTotal, tenant)}</dd>
              </div>
            )}
            <div className={`${styles.summaryRow} ${styles.grandTotal}`}>
              <dt>Gesamt</dt>
              <dd>{formatPrice(cart.basket.grandTotal, tenant)}</dd>
            </div>
          </dl>
          <Link href="/checkout" className={styles.checkoutButton}>
            Zur Kasse
          </Link>
        </aside>
      </div>
    </>
  );
}
