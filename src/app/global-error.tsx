'use client';

import React from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ backgroundColor: '#FAF6F0', color: '#1A1512', fontFamily: 'sans-serif', margin: 0 }}>
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            textAlign: 'center',
          }}
        >
          <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem' }}>NityaDham is momentarily unavailable</h1>
          <p style={{ fontSize: '0.9rem', opacity: 0.8, maxWidth: '28rem', marginBottom: '1rem' }}>
            Please retry in a moment. Your offline data remains intact in your browser.
          </p>
          {error.digest && (
            <p style={{ fontSize: '0.75rem', opacity: 0.6, marginBottom: '1rem' }}>Ref: {error.digest}</p>
          )}
          <button
            type="button"
            onClick={() => reset()}
            style={{
              backgroundColor: '#C83E2B',
              color: '#FAF6F0',
              border: 'none',
              borderRadius: '9999px',
              padding: '10px 22px',
              cursor: 'pointer',
              fontSize: '0.875rem',
            }}
          >
            Reload Sanctuary
          </button>
        </div>
      </body>
    </html>
  );
}
