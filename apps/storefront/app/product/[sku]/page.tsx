import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';

import { getProduct, IcmError } from '@ish/icm-client';
import { addToCart } from '@/app/actions/cart';
import { formatPrice } from '@/lib/format';
import { icmClientFor } from '@/lib/icm';
import { getTenant, hasFeature } from '@/lib/tenant';

import styles from './page.module.scss';

interface ProductPageProps {
  params: Promise<{ sku: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { sku } = await params;

  try {
    const tenant = await getTenant();
    const product = await getProduct(icmClientFor(tenant), decodeURIComponent(sku));

    return {
      title: product.seoAttributes?.metaTitle || product.name,
      description: product.seoAttributes?.metaDescription || product.shortDescription,
    };
  } catch {
    return {};
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { sku } = await params;

  const tenant = await getTenant();
  const client = icmClientFor(tenant);

  try {
    const product = await getProduct(client, decodeURIComponent(sku));
    const image = product.images.find(i => i.typeID === 'L' && i.primary) ?? product.images.find(i => i.typeID === 'L');
    const onSale = product.salePrice && product.listPrice && product.salePrice.value < product.listPrice.value;

    return (
      <article className={styles.product}>
        <div className={styles.imageWrap}>
          {image ? (
            <Image src={image.url} alt={product.name} width={500} height={500} priority className={styles.image} />
          ) : (
            <span>Kein Bild</span>
          )}
        </div>

        <div className={styles.details}>
          {product.manufacturer && <span className={styles.manufacturer}>{product.manufacturer}</span>}
          <h1 className={styles.name}>{product.name}</h1>

          {hasFeature(tenant, 'ratings') && product.averageRating !== undefined && (
            <span className={styles.rating}>
              {'★'.repeat(Math.round(product.averageRating))}
              {'☆'.repeat(5 - Math.round(product.averageRating))}
              {product.numberOfReviews ? ` (${product.numberOfReviews})` : ''}
            </span>
          )}

          {product.shortDescription && <p className={styles.shortDescription}>{product.shortDescription}</p>}

          <div className={styles.priceRow}>
            <span className={onSale ? styles.salePrice : styles.price}>{formatPrice(product.salePrice, tenant)}</span>
            {onSale && <s className={styles.listPrice}>{formatPrice(product.listPrice, tenant)}</s>}
          </div>

          <p className={product.available ? styles.inStock : styles.outOfStock}>
            {product.available ? 'Auf Lager' : 'Nicht verfügbar'}
          </p>

          <form action={addToCart} className={styles.addToCartForm}>
            <input type="hidden" name="sku" value={product.sku} />
            <label className={styles.quantityLabel}>
              Menge
              <input
                type="number"
                name="quantity"
                defaultValue={product.minOrderQuantity ?? 1}
                min={1}
                max={999}
                className={styles.quantityInput}
              />
            </label>
            <button type="submit" className={styles.addToCart} disabled={!product.available}>
              In den Warenkorb
            </button>
          </form>

          {product.longDescription && (
            <div className={styles.longDescription} dangerouslySetInnerHTML={{ __html: product.longDescription }} />
          )}
        </div>
      </article>
    );
  } catch (error) {
    if (error instanceof IcmError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}
