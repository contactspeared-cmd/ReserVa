import React, { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Textarea } from './Input';

/**
 * Confirmation dialog. Set `reasonLabel` to collect an optional/required reason,
 * which is passed to onConfirm(reason).
 */
export const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  isLoading = false,
  reasonLabel,
  reasonRequired = false,
  reasonPlaceholder,
}) => {
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (isOpen) setReason('');
  }, [isOpen]);

  const blocked = reasonRequired && reason.trim().length < 3;

  return (
    <Modal
      isOpen={isOpen}
      onClose={isLoading ? () => {} : onClose}
      title={title}
      maxWidth="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            {cancelLabel}
          </Button>
          <Button variant={variant} onClick={() => onConfirm(reason.trim() || undefined)} isLoading={isLoading} disabled={blocked}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="res-stack res-stack--sm">
        {message && <div className="res-text-sm res-text-muted">{message}</div>}
        {reasonLabel && (
          <Textarea
            label={reasonLabel}
            optional={!reasonRequired}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={reasonPlaceholder}
            maxLength={300}
            rows={3}
          />
        )}
      </div>
    </Modal>
  );
};
