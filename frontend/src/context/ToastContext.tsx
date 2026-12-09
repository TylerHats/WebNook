import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType>({ showToast: () => {} });

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    return () => {
      for (const timer of timersRef.current.values()) {
        clearTimeout(timer);
      }
      timersRef.current.clear();
    };
  }, []);

  const removeToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Math.random().toString(36).substring(2);
    setToasts(prev => [...prev, { id, message, type }]);

    const durationMs = type === 'warning' || type === 'error' ? 6500 : 4000;
    const timer = setTimeout(() => {
      timersRef.current.delete(id);
      setToasts(prev => prev.filter(t => t.id !== id));
    }, durationMs);
    timersRef.current.set(id, timer);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="toast-container" aria-live="polite">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className="toast-item"
            role="status"
            style={
              toast.type === 'warning'
                ? { borderColor: '#f59e0b', background: 'rgba(69, 26, 3, 0.94)', color: '#fef3c7' }
                : toast.type === 'error'
                  ? { borderColor: '#ef4444' }
                  : undefined
            }
          >
            {toast.type === 'success' && <CheckCircle2 size={18} color="#22c55e" aria-hidden="true" />}
            {toast.type === 'error' && <AlertCircle size={18} color="#ef4444" aria-hidden="true" />}
            {toast.type === 'warning' && <AlertTriangle size={18} color="#f59e0b" aria-hidden="true" />}
            {toast.type === 'info' && <Info size={18} color="#3b82f6" aria-hidden="true" />}
            <span style={{ fontSize: '0.95rem', flex: 1 }}>{toast.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => removeToast(toast.id)}
              style={{
                background: 'none',
                border: 'none',
                color: 'inherit',
                padding: '0.15rem',
                cursor: 'pointer',
                opacity: 0.75,
                display: 'inline-flex',
                alignItems: 'center'
              }}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);
