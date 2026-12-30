import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

interface ToastContextValue {
  showToast: (title: string, message?: string, type?: ToastType, durationMs?: number) => void;
  success: (title: string, message?: string, durationMs?: number) => void;
  error: (title: string, message?: string, durationMs?: number) => void;
  warning: (title: string, message?: string, durationMs?: number) => void;
  info: (title: string, message?: string, durationMs?: number) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (title: string, message?: string, type: ToastType = 'info', durationMs = 4500) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-4), { id, type, title, message }]);
      setTimeout(() => dismiss(id), durationMs);
    },
    [dismiss]
  );

  const value: ToastContextValue = {
    showToast,
    success: (title, message, durationMs) => showToast(title, message, 'success', durationMs),
    error: (title, message, durationMs) => showToast(title, message, 'error', durationMs),
    warning: (title, message, durationMs) => showToast(title, message, 'warning', durationMs),
    info: (title, message, durationMs) => showToast(title, message, 'info', durationMs),
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`animate-slide-up flex items-start gap-3 rounded-xl border bg-white p-3.5 shadow-lg ${
              t.type === 'success'
                ? 'border-care-200'
                : t.type === 'error'
                  ? 'border-red-200'
                  : t.type === 'warning'
                    ? 'border-amber-300 bg-amber-50'
                    : 'border-medical-200'
            }`}
          >
            {t.type === 'success' && <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-care-600" />}
            {t.type === 'error' && <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />}
            {t.type === 'warning' && <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />}
            {t.type === 'info' && <Info className="mt-0.5 h-5 w-5 shrink-0 text-medical-600" />}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">{t.title}</p>
              {t.message && <p className="mt-0.5 text-xs text-slate-600">{t.message}</p>}
            </div>
            <button onClick={() => dismiss(t.id)} className="text-slate-400 hover:text-slate-600">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
