'use client';

import React, { useEffect } from 'react';
import { RefreshCw } from 'lucide-react';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Client-side structured log without leaking internals to the DOM
    console.error('[NityaDham UI Error]', error.digest || error.name);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-6 text-center space-y-4">
      <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">Temporary Interruption</p>
      <h1 className="font-display text-3xl font-semibold text-text-primary">Something went gently wrong</h1>
      <p className="text-sm text-text-secondary max-w-md">
        Your saved scriptures, routines, and Japamala progress remain safe. Please try again.
      </p>
      {error.digest && (
        <p className="text-[11px] font-mono text-text-muted">Reference: {error.digest}</p>
      )}
      <button
        type="button"
        onClick={() => reset()}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-accent-primary text-parchment text-sm font-medium hover:opacity-90 transition"
      >
        <RefreshCw className="w-4 h-4" />
        Try Again
      </button>
    </div>
  );
}
