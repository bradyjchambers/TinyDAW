import React, { useRef } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import type { ToastItem } from '../../hooks/useToasts';

interface ToastRegionProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  onPauseChange?: (paused: boolean) => void;
}

/**
 * Accessible notification container with visually-hidden live regions for screen readers,
 * persistent error cards, and focus-preserving dismissal.
 */
export const ToastRegion: React.FC<ToastRegionProps> = ({
  toasts,
  onDismiss,
  onPauseChange,
}) => {
  const dismissRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const latestError = [...toasts].reverse().find((t) => t.severity === 'error');
  const latestPolite = [...toasts].reverse().find((t) => t.severity !== 'error');

  const handleDismiss = (id: string) => {
    const idx = toasts.findIndex((t) => t.id === id);
    const remaining = toasts.filter((t) => t.id !== id);
    const nextTarget = remaining[idx] ?? remaining[idx - 1] ?? null;

    onDismiss(id);

    if (nextTarget) {
      requestAnimationFrame(() => {
        dismissRefs.current.get(nextTarget.id)?.focus();
      });
    }
  };

  return (
    <div
      className="toast-region"
      role="region"
      aria-label="Notifications"
      onMouseEnter={() => onPauseChange?.(true)}
      onMouseLeave={() => onPauseChange?.(false)}
      onFocusCapture={() => onPauseChange?.(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          onPauseChange?.(false);
        }
      }}
    >
      <div className="visually-hidden" aria-live="assertive" aria-atomic="true">
        {latestError ? `${latestError.title}: ${latestError.message}` : ''}
      </div>
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {latestPolite ? `${latestPolite.title}: ${latestPolite.message}` : ''}
      </div>

      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast-card is-${toast.severity}`}
          role={toast.severity === 'error' ? 'alert' : 'status'}
        >
          <span className="toast-icon" aria-hidden="true">
            {toast.severity === 'info' ? (
              <Check size={14} strokeWidth={2.5} />
            ) : (
              <AlertTriangle size={14} strokeWidth={2.2} />
            )}
          </span>
          <div className="toast-body">
            {toast.title && <strong className="toast-title">{toast.title}</strong>}
            <p className="toast-message">{toast.message}</p>
          </div>
          <button
            ref={(el) => {
              if (el) dismissRefs.current.set(toast.id, el);
              else dismissRefs.current.delete(toast.id);
            }}
            type="button"
            className="icon-btn toast-dismiss-btn"
            onClick={() => handleDismiss(toast.id)}
            aria-label={`Dismiss notification: ${toast.title || toast.message}`}
            title="Dismiss notification"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
};
