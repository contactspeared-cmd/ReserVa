import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/common/Icon';

const ToastContext = createContext(null);

const ICONS = { success: 'check', error: 'warning', warning: 'warning', info: 'info' };
const MAX_TOASTS = 4;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());
  const nextId = useRef(1);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const show = useCallback(
    (message, type = 'info', { duration } = {}) => {
      if (!message) return null;
      const id = nextId.current++;
      setToasts((list) => {
        // Collapse identical messages instead of stacking duplicates.
        const filtered = list.filter((t) => t.message !== message);
        return [...filtered, { id, message, type }].slice(-MAX_TOASTS);
      });
      const ms = duration ?? (type === 'error' ? 6000 : 4000);
      timers.current.set(id, setTimeout(() => dismiss(id), ms));
      return id;
    },
    [dismiss]
  );

  const api = useMemo(
    () => ({
      show,
      dismiss,
      success: (m, o) => show(m, 'success', o),
      error: (m, o) => show(m, 'error', o),
      info: (m, o) => show(m, 'info', o),
      warning: (m, o) => show(m, 'warning', o),
    }),
    [show, dismiss]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="res-toast-stack" aria-live="polite" aria-relevant="additions">
        {toasts.map((t) => (
          <div key={t.id} role={t.type === 'error' ? 'alert' : 'status'} className={`res-toast res-toast--${t.type}`}>
            <Icon name={ICONS[t.type] || 'info'} size={18} />
            <span className="res-toast__message">{t.message}</span>
            <button type="button" className="res-toast__close" onClick={() => dismiss(t.id)} aria-label="Dismiss notification">
              <Icon name="close" size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

const noop = () => null;
const fallback = { show: noop, dismiss: noop, success: noop, error: noop, info: noop, warning: noop };

/** Access the global toast stack: const toast = useToast(); toast.success('Saved'). */
export function useToast() {
  return useContext(ToastContext) || fallback;
}
