import React, { useEffect } from 'react';
import { Icon } from './Icon';

export interface ToastProps {
  message: string;
  type?: 'success' | 'error' | 'warning' | 'info';
  onClose: () => void;
  duration?: number;
}

export const Toast: React.FC<ToastProps> = ({
  message,
  type = 'info',
  onClose,
  duration = 4000,
}) => {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [message, duration, onClose]);

  if (!message) return null;

  const typeConfig = {
    success: {
      bg: 'bg-emerald-900 text-white',
      icon: 'check' as const,
    },
    error: {
      bg: 'bg-[#7A1020] text-white',
      icon: 'warning' as const,
    },
    warning: {
      bg: 'bg-amber-900 text-white',
      icon: 'warning' as const,
    },
    info: {
      bg: 'bg-zinc-900 text-white',
      icon: 'bell' as const,
    },
  }[type];

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-50 flex max-w-sm items-center gap-3 rounded-xl p-4 shadow-xl border border-white/10 animate-in slide-in-from-bottom-4 duration-300 pointer-events-auto"
      style={{ backgroundColor: type === 'error' ? '#7A1020' : '#18181B', color: '#FFFFFF' }}
    >
      <Icon name={typeConfig.icon} className="h-5 w-5 shrink-0 text-white/90" />
      <span className="text-sm font-medium leading-snug flex-1">{message}</span>
      <button
        onClick={onClose}
        aria-label="Dismiss toast"
        className="ml-2 rounded-md p-1 text-white/70 hover:bg-white/10 hover:text-white transition"
      >
        <Icon name="close" className="h-4 w-4" />
      </button>
    </div>
  );
};
