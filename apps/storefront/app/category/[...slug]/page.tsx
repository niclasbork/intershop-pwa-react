import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { getCategory, getCategoryProducts, IcmError } from '@ish/icm-client';
import { Breadcrumbs } from '@/components/catalog/Breadcrumbs';
import { SortSelect } from '@/components/catalog/SortSelect';
import { Pagination } from '@/components/pagination/Pagination';
import { ProductCard } from '@/components/product/ProductCard';
import { icmClientFor } from '@/lib/icm';
import { getTenant } from '@/lib/tenant';

import styles from './page.module.scss';

const PAGE_SIZE = 24;

interface CategoryPageProps {
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<{ page?: string; sort?: string }>;
}

async function loadCategory(slug: string[]) {
  const uniqueId = slug.map(decodeURIComponent).join('/');
  const tenant = await getTenant();
  const client = icmClientFor(tenant);

  return { uniqueId, tenant, client };
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;

  try {
    const { uniqueId, client } = await loadCategory(slug);
    const category = await getCategory(client, uniqueId);

    return { title: category.name, description: category.description };
  } catch {
    return {};
  }
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const [{ slug }, { page, sort }] = await Promise.all([params, searchParams]);
  const currentPage = Math.max(1, Number(page) || 1);
  const { uniqueId, tenant, client } = await loadCategory(slug);

  try {
    const [category, result] = await Promise.all([
      getCategory(client, uniqueId),
      getCategoryProducts(client, uniqueId, {
        amount: PAGE_SIZE,
        offset: (currentPage - 1) * PAGE_SIZE,
        sortKey: sort || undefined,
      }),
    ]);

    return (
      <>
        <Breadcrumbs path={category.path} />
        <h1 className={styles.title}>{category.name}</h1>
        {category.description && <p className={styles.description}>{category.description}</p>}

        {category.subCategories.length > 0 && (
          <div className={styles.subCategories}>
            {category.subCategories.map(sub => (
              <Link key={sub.uniqueId} href={`/category/${sub.uniqueId}`} className={styles.chip}>
                {sub.name}
              </Link>
            ))}
          </div>
        )}

        {result.products.length > 0 ? (
          <>
            <div className={styles.toolbar}>
              <p className={styles.resultCount}>
                Seite {currentPage} — {result.total} Produkte
              </p>
              <SortSelect current={sort} />
            </div>
            <div className={styles.grid}>
              {result.products.map(product => (
                <ProductCard key={product.sku} product={product} tenant={tenant} />
              ))}
            </div>
            <Pagination
              basePath={`/category/${uniqueId}`}
              query={sort ? { sort } : undefined}
              currentPage={currentPage}
              pageSize={PAGE_SIZE}
              total={result.total}
            />
          </>
        ) : (
          <p className={styles.resultCount}>Keine Produkte direkt in dieser Kategorie — wähle eine Unterkategorie.</p>
        )}
      </>
    );
  } catch (error) {
    if (error instanceof IcmError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}
