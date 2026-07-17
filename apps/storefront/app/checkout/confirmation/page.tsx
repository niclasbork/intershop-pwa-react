import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Bestellbestätigung', robots: { index: false } };

interface ConfirmationPageProps {
  searchParams: Promise<{ order?: string; total?: string }>;
}

export default async function ConfirmationPage({ searchParams }: ConfirmationPageProps) {
  const { order, total } = await searchParams;

  return (
    <div style={{ padding: '4rem 0', textAlign: 'center', maxWidth: 560, margin: '0 auto' }}>
      <h1 style={{ color: 'var(--color-primary)' }}>Danke für deine Bestellung! 🎉</h1>
      {order && (
        <p style={{ fontSize: '1.1rem' }}>
          Bestellnummer: <strong>{order}</strong>
          {total && (
            <>
              <br />
              Bestellwert: <strong>{total}</strong>
            </>
          )}
        </p>
      )}
      <p style={{ color: 'var(--color-text-muted)' }}>
        Die Bestellung wurde im ICM angelegt. Eingeloggte Nutzer finden sie unter „Mein Konto“.
      </p>
      <Link href="/" style={{ color: 'var(--color-primary)', fontWeight: 600 }}>
        Weiter einkaufen
      </Link>
    </div>
  );
}
