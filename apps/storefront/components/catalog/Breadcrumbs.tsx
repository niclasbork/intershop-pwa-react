import Link from 'next/link';

import { CategoryPathEntry } from '@ish/icm-client';

import styles from './Breadcrumbs.module.scss';

export function Breadcrumbs({ path }: { path: CategoryPathEntry[] }) {
  if (path.length === 0) {
    return undefined;
  }

  return (
    <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
      <Link href="/">Home</Link>
      {path.map((entry, index) => (
        <span key={entry.uniqueId}>
          <span className={styles.separator}>/</span>
          {index === path.length - 1 ? (
            <span aria-current="page">{entry.name}</span>
          ) : (
            <Link href={`/category/${entry.uniqueId}`}>{entry.name}</Link>
          )}
        </span>
      ))}
    </nav>
  );
}
