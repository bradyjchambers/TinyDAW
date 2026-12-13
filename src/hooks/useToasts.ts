import { useCallback, useEffect, useRef, useState } from 'react';

export type ToastSeverity = 'error' | 'warn' | 'info';

export interface ToastInput {
  severity: ToastSeverity;
  title: string;
  message: string;
  persistent?: boolean;
}

export interface ToastItem {
  id: string;
  severity: ToastSeverity;
  title: string;
  message: string;
  createdAt: number;
  persistent: boolean;
}

export const MAX_TOASTS = 4;
export const AUTO_DISMISS_MS = 6000;

/**
 * Pure queue helper that appends a toast while deduplicating identical active
 * `(severity, title, message)` notifications and capping the stack at `MAX_TOASTS`.
 * When dropping an overflow item, prefers keeping active error toasts over info/warn.
 */
export function enqueueToast(
  current: ToastItem[],
  input: ToastInput,
  now = Date.now(),
  id = `toast_${now}_${Math.random().toString(36).slice(2, 7)}`,
): ToastItem[] {
  const title = input.title.trim();
  const message = input.message.trim();
  if (!title && !message) return current;

  const duplicate = current.some(
    (item) =>
      item.severity === input.severity &&
      item.title === title &&
      item.message === message,
  );
  if (duplicate) return current;

  const persistent = input.persistent ?? input.severity === 'error';
  const nextItem: ToastItem = {
    id,
    severity: input.severity,
    title,
    message,
    createdAt: now,
    persistent,
  };

  let next = [...current, nextItem];
  if (next.length > MAX_TOASTS) {
    const dropIdx = next.findIndex((item) => item.severity !== 'error');
    const idxToRemove = dropIdx >= 0 ? dropIdx : 0;
    next = next.filter((_, idx) => idx !== idxToRemove);
  }
  return next;
}

/** Pure queue helper that removes a toast by ID. */
export function dismissToastById(current: ToastItem[], id: string): ToastItem[] {
  if (!current.some((t) => t.id === id)) return current;
  return current.filter((t) => t.id !== id);
}

interface UseToastsOptions {
  pauseAutoDismiss?: boolean;
}

/**
 * Manages accessible runtime notifications with deduplication, persistent error toasts,
 * auto-dismissal for non-error toasts (paused on hover/focus/modal), and `ariaNotify` support.
 */
export function useToasts(options?: UseToastsOptions) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const pauseAutoDismiss = Boolean(options?.pauseAutoDismiss);
  const seqRef = useRef(0);

  const pushToast = useCallback((input: ToastInput) => {
    seqRef.current += 1;
    const now = Date.now();
    const id = `toast_${now}_${seqRef.current}`;
    setToasts((prev) => {
      const next = enqueueToast(prev, input, now, id);
      if (next !== prev && typeof document !== 'undefined') {
        const doc = document as Document & {
          ariaNotify?: (msg: string, opts?: { priority?: 'normal' | 'high' }) => void;
        };
        if (typeof doc.ariaNotify === 'function') {
          const text = input.title ? `${input.title}: ${input.message}` : input.message;
          try {
            doc.ariaNotify(text, { priority: input.severity === 'error' ? 'high' : 'normal' });
          } catch {
            // Fallback live region in ToastRegion handles announcements
          }
        }
      }
      return next;
    });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => dismissToastById(prev, id));
  }, []);

  const clearToasts = useCallback(() => {
    setToasts([]);
  }, []);

  useEffect(() => {
    if (pauseAutoDismiss) return;
    const transient = toasts.filter((t) => !t.persistent);
    if (transient.length === 0) return;

    const timer = window.setTimeout(() => {
      const oldestTransient = transient[0];
      if (oldestTransient) {
        setToasts((prev) => dismissToastById(prev, oldestTransient.id));
      }
    }, AUTO_DISMISS_MS);

    return () => window.clearTimeout(timer);
  }, [toasts, pauseAutoDismiss]);

  return {
    toasts,
    pushToast,
    dismissToast,
    clearToasts,
  };
}
