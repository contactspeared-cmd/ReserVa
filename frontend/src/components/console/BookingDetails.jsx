import React from 'react';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { formatDay, formatTime, formatTimeRange, referenceOf, VEHICLE_TYPE_LABEL } from '../../utils/format';

/** Who booked, with what, and how to reach them. */
export function BookingDetails({ reservation: r, onClose }) {
  const rows = r
    ? [
        ['Driver', r.user?.isFaculty ? `${r.user.fullName} (Faculty)` : r.user?.fullName],
        ['Phone', r.user?.phone && <a href={`tel:${r.user.phone}`}>{r.user.phone}</a>],
        ['Email', r.user?.email && <a href={`mailto:${r.user.email}`}>{r.user.email}</a>],
        ['ID number', r.user?.idNumber],
        ['College', r.user?.college],
        ['Plate', <span key="p" className="res-code">{r.vehicle?.plateNumber}</span>],
        ['Vehicle', [VEHICLE_TYPE_LABEL[r.vehicle?.type], r.vehicle?.model, r.vehicle?.color].filter(Boolean).join(' · ')],
        ['Slot', r.slot?.zone?.name ? `${r.slot.slotNumber}, ${r.slot.zone.name}` : r.slot?.slotNumber],
        ['When', `${formatDay(r.startTime)}, ${formatTimeRange(r.startTime, r.endTime)}`],
        ['Parked', r.checkedInAt && formatTime(r.checkedInAt)],
        ['Left the bay', r.checkedOutAt && formatTime(r.checkedOutAt)],
        ['Left the lot', r.exitedAt && formatTime(r.exitedAt)],
        ['Reference', <span key="r" className="res-code">{referenceOf(r)}</span>],
      ].filter(([, v]) => v)
    : [];
  return (
    <Modal
      isOpen={Boolean(r)}
      onClose={onClose}
      maxWidth="sm"
      title={r?.user?.fullName || 'Booking'}
      footer={<Button variant="outline" onClick={onClose}>Close</Button>}
    >
      {r && (
        <div className="res-stack res-stack--sm">
          <div><Badge status={r.status} /></div>
          <dl className="res-dl">
            {rows.map(([k, v]) => (
              <div key={k} className="res-dl__row">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </Modal>
  );
}
