import Link from 'next/link';

import { getCategoryTree } from '@ish/icm-client';
import { icmClientFor } from '@/lib/icm';
import { getTenant } from '@/lib/tenant';

import styles from './page.module.scss';

export default async function HomePage() {
  const tenant = await getTenant();
  const client = icmClientFor(tenant);
  const categories = await getCategoryTree(client, 2);

  return (
    <>
      <section className={styles.hero}>
        <h1>{tenant.name}</h1>
        <p>
          React/Next.js Storefront gegen das ICM-Backend <code>{tenant.channel}</code>
        </p>
      </section>

      <div className={styles.grid}>
        {categories.map(category => (
          <Link key={category.uniqueId} href={`/category/${category.uniqueId}`} className={styles.tile}>
            <h2>{category.name}</h2>
            <p>{category.description}</p>
            <span className={styles.count}>{category.productCount} Produkte</span>
          </Link>
        ))}
      </div>
    </>
  );
}
