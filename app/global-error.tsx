'use client';

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="es-CL">
      <body style={{ fontFamily: 'system-ui, sans-serif', display: 'grid', placeItems: 'center', minHeight: '100dvh', margin: 0 }}>
        <div style={{ textAlign: 'center', padding: 24 }}>
          <h1 style={{ fontSize: 20 }}>Algo salió mal</h1>
          <p style={{ color: '#5b6474' }}>Intenta recargar la página.</p>
          <button
            onClick={reset}
            style={{ marginTop: 12, padding: '10px 18px', borderRadius: 12, border: 0, background: '#0f172a', color: '#fff' }}
          >
            Reintentar
          </button>
        </div>
      </body>
    </html>
  );
}
