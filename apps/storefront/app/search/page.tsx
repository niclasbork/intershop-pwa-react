import type { Metadata } from 'next';

import { searchProducts } from '@ish/icm-client';
import { Pagination } from '@/components/pagination/Pagination';
import { ProductCard } from '@/components/product/ProductCard';
import { icmClientFor } from '@/lib/icm';
import { getTenant } from '@/lib/tenant';

import styles from './page.module.scss';

const PAGE_SIZE = 24;

interface SearchPageProps {
  searchParams: Promise<{ q?: string; page?: string }>;
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const { q } = await searchParams;

  return { title: q ? `Suche: ${q}` : 'Suche', robots: { index: false } };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q, page } = await searchParams;
  const term = q?.trim();
  const currentPage = Math.max(1, Number(page) || 1);

  if (!term) {
    return <h1 className={styles.title}>Wonach suchst du?</h1>;
  }

  const tenant = await getTenant();
  const client = icmClientFor(tenant);
  const result = await searchProducts(client, term, {
    amount: PAGE_SIZE,
    offset: (currentPage - 1) * PAGE_SIZE,
  });

  return (
    <>
      <h1 className={styles.title}>Suchergebnisse für „{term}“</h1>
      <p className={styles.resultCount}>
        {result.total} {result.total === 1 ? 'Treffer' : 'Treffer'}
      </p>

      {result.products.length > 0 && (
        <div className={styles.grid}>
          {result.products.map(product => (
            <ProductCard key={product.sku} product={product} tenant={tenant} />
          ))}
        </div>
      )}

      <Pagination basePath="/search" query={{ q: term }} currentPage={currentPage} pageSize={PAGE_SIZE} total={result.total} />
    </>
  );
}
