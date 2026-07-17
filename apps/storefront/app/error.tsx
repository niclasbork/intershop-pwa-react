'use client';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div style={{ padding: '4rem 0', textAlign: 'center' }}>
      <h1>Da ist etwas schiefgelaufen</h1>
      <p style={{ color: 'var(--color-text-muted)' }}>
        Das Backend hat nicht geantwortet oder einen Fehler geliefert. Der Demo-Server wird gelegentlich neu gestartet —
        meist hilft ein neuer Versuch.
      </p>
      <button
        type="button"
        onClick={reset}
        style={{
          background: 'var(--color-primary)',
          color: '#fff',
          border: 'none',
          borderRadius: 'var(--radius)',
          padding: '0.7rem 1.5rem',
          fontSize: '1rem',
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        Erneut versuchen
      </button>
    </div>
  );
}
