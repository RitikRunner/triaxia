import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastNotification } from '../types/template';

interface ToastBannerProps {
  toasts: ToastNotification[];
  onDismiss: (id: string) => void;
}

export function ToastBanner({ toasts, onDismiss }: ToastBannerProps) {
  if (toasts.length === 0) {
    return null;
  }

  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.kind}`}>
          <div className="toast-icon">
            {toast.kind === 'success' && <CheckCircle2 size={16} />}
            {toast.kind === 'warning' && <AlertTriangle size={16} />}
            {toast.kind === 'error' && <AlertCircle size={16} />}
            {toast.kind === 'info' && <Info size={16} />}
          </div>
          <div className="toast-content">
            <strong>{toast.title}</strong>
            {toast.detail && <p>{toast.detail}</p>}
          </div>
          <button
            type="button"
            className="toast-close"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
