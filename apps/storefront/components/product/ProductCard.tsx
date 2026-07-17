import Image from 'next/image';
import Link from 'next/link';

import { ProductListItem } from '@ish/icm-client';
import { TenantConfig } from '@/config/tenants';
import { formatPrice } from '@/lib/format';

import styles from './ProductCard.module.scss';

interface ProductCardProps {
  product: ProductListItem;
  tenant: TenantConfig;
}

export function ProductCard({ product, tenant }: ProductCardProps) {
  const onSale = product.salePrice && product.listPrice && product.salePrice.value < product.listPrice.value;

  return (
    <Link href={`/product/${product.sku}`} className={styles.card}>
      <div className={styles.imageWrap}>
        {product.image ? (
          <Image src={product.image} alt={product.name} width={270} height={270} className={styles.image} />
        ) : (
          <span className={styles.noImage}>Kein Bild</span>
        )}
      </div>

      {product.manufacturer && <span className={styles.manufacturer}>{product.manufacturer}</span>}
      <h3 className={styles.name}>{product.name}</h3>

      <div className={styles.priceRow}>
        <span className={onSale ? styles.salePrice : styles.price}>{formatPrice(product.salePrice, tenant)}</span>
        {onSale && <s className={styles.listPrice}>{formatPrice(product.listPrice, tenant)}</s>}
      </div>
    </Link>
  );
}
