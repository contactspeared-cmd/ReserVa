import React, { useState } from 'react';
import { ConfirmModal } from '../common/ConfirmModal';
import { useToast } from '../../context/ToastContext';
import { referenceOf } from '../../utils/format';

const COPY = {
  occupied: {
    title: 'Check in this vehicle?',
    body: (r) => `${r.vehicle?.plateNumber || 'The vehicle'} will be marked as parked in slot ${r.slot?.slotNumber}.`,
    confirm: 'Check in',
    done: 'Checked in',
  },
  expired: {
    title: 'Check out and release the slot?',
    body: (r) => `Slot ${r.slot?.slotNumber} becomes available right away and the next driver on the waitlist is offered it.`,
    confirm: 'Check out',
    done: 'Checked out',
  },
  cancelled: {
    title: 'Cancel this reservation?',
    body: (r) => `${r.user?.fullName || 'The driver'} will be notified and slot ${r.slot?.slotNumber} is released.`,
    confirm: 'Cancel reservation',
    done: 'Reservation cancelled',
    reason: 'Reason shown to the driver',
    variant: 'danger',
  },
  no_show: {
    title: 'Mark as a no-show?',
    body: (r) => `Use this when ${r.user?.fullName || 'the driver'} did not arrive. The slot is released and the driver is notified.`,
    confirm: 'Mark no-show',
    done: 'Marked as no-show',
    reason: 'Note',
    variant: 'danger',
  },
};

/**
 * Confirm-then-apply flow for reservation lifecycle changes.
 * `perform(reservation, status, reason)` must return a promise.
 */
export function useReservationActions({ perform, onDone, bayEmpty }) {
  const toast = useToast();
  const [pending, setPending] = useState(null); // { reservation, status, override?, message? }
  const [busyId, setBusyId] = useState(null);

  const request = (reservation, status) => setPending({ reservation, status });

  const confirm = async (reason) => {
    if (!pending) return;
    const { reservation, status, override, empty } = pending;
    setBusyId(`${reservation.id}:${status}`);
    try {
      if (empty) await bayEmpty(reservation);
      else await perform(reservation, status, reason, { override: Boolean(override) });
      toast.success(`${COPY[status]?.done || 'Updated'}: ${referenceOf(reservation)}`);
      setPending(null);
      await onDone?.();
    } catch (err) {
      // Outside the check-in window: staff may override with a written reason.
      if (!override && (err.code === 'CHECKIN_TOO_LATE' || err.code === 'CHECKIN_TOO_EARLY')) {
        setPending({ reservation, status, override: true, message: err.message });
        return;
      }
      // The last driver never checked out: let staff confirm the bay is clear.
      if (bayEmpty && err.code === 'BAY_STILL_OCCUPIED') {
        setPending({ reservation, status, empty: true });
        return;
      }
      toast.error(err.message || 'Could not update the reservation.');
    } finally {
      setBusyId(null);
    }
  };

  const copy = pending?.empty
    ? {
        title: 'Is the bay empty?',
        body: (r) => `Another driver is still checked in at ${r.slot?.slotNumber}. If their car has gone, this checks them out and checks this driver in.`,
        confirm: 'Bay is empty, check in',
        variant: 'primary',
      }
    : pending?.override
    ? {
        title: 'Check in outside the allowed time?',
        body: () => `${pending.message} You can still check this driver in; your reason is saved in the audit log.`,
        confirm: 'Check in anyway',
        reason: 'Reason (required)',
        variant: 'danger',
      }
    : pending
      ? COPY[pending.status]
      : null;
  const dialog = (
    <ConfirmModal
      isOpen={Boolean(pending)}
      onClose={() => setPending(null)}
      onConfirm={confirm}
      title={copy?.title}
      message={pending && copy ? copy.body(pending.reservation) : null}
      confirmLabel={copy?.confirm}
      variant={copy?.variant || 'primary'}
      isLoading={Boolean(busyId)}
      reasonLabel={copy?.reason}
      reasonRequired={Boolean(pending?.override)}
    />
  );

  return { request, busyId, dialog };
}
