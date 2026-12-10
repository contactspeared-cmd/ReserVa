import React, { useEffect } from 'react';
import { Icon } from './Icon';

export const Toast = ({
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

  const iconName = {
    success: 'check',
    error: 'warning',
    warning: 'warning',
    info: 'bell',
  }[type];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`res-toast res-toast--${type}`}
      style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 9999 }}
    >
      <Icon name={iconName} size={18} />
      <span style={{ fontSize: '14px', flex: 1, fontWeight: 500 }}>{message}</span>
      <button
        type="button"
        onClick={onClose}
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', display: 'flex', padding: 2 }}
        aria-label="Dismiss"
      >
        <Icon name="close" size={14} />
      </button>
    </div>
  );
};
