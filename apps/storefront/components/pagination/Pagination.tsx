import Link from 'next/link';

import styles from './Pagination.module.scss';

interface PaginationProps {
  /** Pfad der Seite, z.B. /category/Cameras-Camcorders oder /search */
  basePath: string;
  /** Query-Parameter, die erhalten bleiben müssen (z.B. q bei der Suche) */
  query?: Record<string, string>;
  currentPage: number;
  pageSize: number;
  total: number;
}

function pageHref(basePath: string, query: Record<string, string> | undefined, page: number): string {
  const params = new URLSearchParams(query);
  if (page > 1) {
    params.set('page', String(page));
  }
  const search = params.toString();

  return search ? `${basePath}?${search}` : basePath;
}

export function Pagination({ basePath, query, currentPage, pageSize, total }: PaginationProps) {
  const pageCount = Math.ceil(total / pageSize);

  if (pageCount <= 1) {
    return undefined;
  }

  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter(
    page => page === 1 || page === pageCount || Math.abs(page - currentPage) <= 2
  );

  return (
    <nav className={styles.pagination} aria-label="Seitennavigation">
      {currentPage > 1 && (
        <Link href={pageHref(basePath, query, currentPage - 1)} className={styles.link}>
          ‹ Zurück
        </Link>
      )}

      {pages.map((page, index) => (
        <span key={page} className={styles.item}>
          {index > 0 && pages[index - 1] !== page - 1 && <span className={styles.ellipsis}>…</span>}
          {page === currentPage ? (
            <span className={styles.current} aria-current="page">
              {page}
            </span>
          ) : (
            <Link href={pageHref(basePath, query, page)} className={styles.link}>
              {page}
            </Link>
          )}
        </span>
      ))}

      {currentPage < pageCount && (
        <Link href={pageHref(basePath, query, currentPage + 1)} className={styles.link}>
          Weiter ›
        </Link>
      )}
    </nav>
  );
}
