import { useEffect } from 'react';
import { useToast } from '../../context/ToastContext';

/**
 * Legacy bridge: pages that still keep a local `toastMessage` state render
 * <Toast message type onClose />. The message is handed to the global
 * ToastProvider stack and the local state is cleared. Prefer useToast().
 */
export const Toast = ({ message, type = 'info', onClose }) => {
  const toast = useToast();
  useEffect(() => {
    if (!message) return;
    toast.show(message, type);
    onClose?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message, type]);
  return null;
};
