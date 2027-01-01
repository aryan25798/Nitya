'use client';

import React, { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useLanguage } from '@/components/i18n/LanguageContext';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  variant?: 'sanctuary' | 'admin';
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = true,
  loading = false,
  variant = 'sanctuary',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { dict } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, loading, onCancel]);

  if (!open) return null;
  const isAdmin = variant === 'admin';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      onClick={() => !loading && onCancel()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-desc"
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md p-6 space-y-4 border shadow-2xl ${
          isAdmin
            ? 'bg-[#181411] border-[#42372e] text-[#f2eae0]'
            : 'bg-bg-elevated border-border-strong text-text-primary rounded-2xl'
        }`}
      >
        <div className="flex items-start gap-3">
          {destructive && (
            <AlertTriangle
              className={`w-5 h-5 shrink-0 mt-0.5 ${isAdmin ? 'text-red-400' : 'text-red-700'}`}
            />
          )}
          <div className="space-y-1">
            <h2 id="confirm-dialog-title" className="font-display text-xl font-semibold leading-tight">
              {title}
            </h2>
            <p
              id="confirm-dialog-desc"
              className={`text-xs leading-relaxed ${isAdmin ? 'text-[#cec0af]' : 'text-text-secondary'}`}
            >
              {description}
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className={
              isAdmin
                ? 'px-3.5 py-2 border border-[#42372e] text-xs text-[#cec0af] hover:text-white disabled:opacity-40'
                : 'px-4 py-2 rounded-full border border-border-strong text-xs text-text-secondary hover:text-text-primary disabled:opacity-40'
            }
          >
            {cancelLabel ?? dict.common.cancel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={
              destructive
                ? 'px-4 py-2 rounded-full bg-red-700 hover:bg-red-800 text-white text-xs font-medium disabled:opacity-40'
                : isAdmin
                  ? 'px-4 py-2 bg-[#d4a853] hover:bg-[#e2b866] text-[#14110e] text-xs font-semibold disabled:opacity-40'
                  : 'px-4 py-2 rounded-full bg-accent-primary hover:bg-accent-primary-hover text-parchment text-xs font-medium disabled:opacity-40'
            }
          >
            {loading ? dict.common.loading : confirmLabel ?? dict.crud.confirmAction}
          </button>
        </div>
      </div>
    </div>
  );
}
