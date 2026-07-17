import Link from 'next/link';

export default function NotFound() {
  return (
    <div style={{ padding: '4rem 0', textAlign: 'center' }}>
      <h1>404 — Seite nicht gefunden</h1>
      <p>Diese Seite existiert nicht oder ist für diesen Shop nicht verfügbar.</p>
      <Link href="/" style={{ color: 'var(--color-primary)', fontWeight: 600 }}>
        Zur Startseite
      </Link>
    </div>
  );
}
