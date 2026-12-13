import { describe, expect, it } from 'vitest';
import {
  MAX_TOASTS,
  dismissToastById,
  enqueueToast,
  type ToastItem,
} from '../useToasts';

describe('useToasts queue helpers', () => {
  it('enqueues a toast and marks error toasts persistent by default', () => {
    const next = enqueueToast([], {
      severity: 'error',
      title: 'Audio / Pattern Error',
      message: 'SyntaxError in pattern',
    }, 1000, 't1');

    expect(next).toHaveLength(1);
    expect(next[0]).toEqual({
      id: 't1',
      severity: 'error',
      title: 'Audio / Pattern Error',
      message: 'SyntaxError in pattern',
      createdAt: 1000,
      persistent: true,
    });
  });

  it('marks info and warn toasts non-persistent by default', () => {
    const warn = enqueueToast([], {
      severity: 'warn',
      title: 'Offline — synths only',
      message: 'Sample packs unavailable.',
    }, 1000, 't1');
    const info = enqueueToast(warn, {
      severity: 'info',
      title: 'Saved',
      message: 'Project exported.',
    }, 1001, 't2');

    expect(info[0].persistent).toBe(false);
    expect(info[1].persistent).toBe(false);
  });

  it('deduplicates identical active severity/title/message notifications', () => {
    const first = enqueueToast([], {
      severity: 'error',
      title: 'Audio / Pattern Error',
      message: 'ReferenceError: foo',
    }, 1000, 't1');
    const second = enqueueToast(first, {
      severity: 'error',
      title: 'Audio / Pattern Error',
      message: 'ReferenceError: foo',
    }, 1005, 't2');

    expect(second).toBe(first);
    expect(second).toHaveLength(1);
  });

  it('caps the stack at MAX_TOASTS and prefers dropping non-error toasts first', () => {
    let list: ToastItem[] = [];
    list = enqueueToast(list, { severity: 'error', title: 'E1', message: 'err 1' }, 1, 't1');
    list = enqueueToast(list, { severity: 'warn', title: 'W1', message: 'warn 1' }, 2, 't2');
    list = enqueueToast(list, { severity: 'info', title: 'I1', message: 'info 1' }, 3, 't3');
    list = enqueueToast(list, { severity: 'info', title: 'I2', message: 'info 2' }, 4, 't4');
    list = enqueueToast(list, { severity: 'info', title: 'I3', message: 'info 3' }, 5, 't5');

    expect(list).toHaveLength(MAX_TOASTS);
    expect(list.map((t) => t.id)).toEqual(['t1', 't3', 't4', 't5']);
  });

  it('dismissToastById removes matching toast and returns same array when absent', () => {
    const list = enqueueToast([], { severity: 'info', title: 'Hi', message: 'There' }, 1, 't1');
    expect(dismissToastById(list, 'missing')).toBe(list);
    expect(dismissToastById(list, 't1')).toEqual([]);
  });
});
