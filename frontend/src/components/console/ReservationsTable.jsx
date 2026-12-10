import React from 'react';
import { Table } from '../common/Table';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { formatDay, formatTimeRange, referenceOf, VEHICLE_TYPE_LABEL } from '../../utils/format';

/** Lifecycle actions offered for a reservation in a given status. */
export function reservationActions(status) {
  if (status === 'reserved') {
    return [
      { status: 'occupied', label: 'Check in', variant: 'primary' },
      { status: 'no_show', label: 'No-show', variant: 'outline' },
      { status: 'cancelled', label: 'Cancel', variant: 'ghost' },
    ];
  }
  if (status === 'occupied') return [{ status: 'expired', label: 'Check out', variant: 'primary' }];
  if (status === 'overstay') return [{ status: 'expired', label: 'Car has left', variant: 'primary' }];
  return [];
}

/**
 * Reservation list shared by the admin and staff consoles.
 * onAction(row, nextStatus) is called for lifecycle buttons.
 */
export function ReservationsTable({ rows, isLoading, onAction, onView, showZone = false, busyId, empty, sort, onSortChange }) {
  const columns = [
    {
      key: 'reference',
      header: 'Booking',
      sortable: !onSortChange,
      sortValue: (r) => referenceOf(r),
      render: (r) => (
        <div>
          <span className="res-code res-code--accent">{referenceOf(r)}</span>
          {onView ? (
            <button type="button" className="res-link-button res-cell-primary" style={{ display: 'block' }} onClick={() => onView(r)}>
              {r.user?.fullName || 'View booking'}
            </button>
          ) : (
            <span className="res-cell-primary">{r.user?.fullName || '—'}</span>
          )}
          <span className="res-cell-secondary">{r.user?.email}</span>
        </div>
      ),
    },
    {
      key: 'slot',
      header: showZone ? 'Zone & slot' : 'Slot',
      sortable: !onSortChange,
      sortValue: (r) => r.slot?.slotNumber,
      render: (r) => (
        <div>
          <span className="res-cell-primary res-code">{r.slot?.slotNumber}</span>
          {showZone && <span className="res-cell-secondary">{r.slot?.zone?.name}</span>}
        </div>
      ),
    },
    {
      key: 'vehicle',
      header: 'Vehicle',
      sortable: !onSortChange,
      sortValue: (r) => r.vehicle?.plateNumber,
      render: (r) => (
        <div>
          <span className="res-cell-primary res-code">{r.vehicle?.plateNumber}</span>
          <span className="res-cell-secondary">
            {[VEHICLE_TYPE_LABEL[r.vehicle?.type], r.vehicle?.model, r.vehicle?.color].filter(Boolean).join(' · ') || '—'}
          </span>
        </div>
      ),
    },
    {
      key: 'startTime',
      header: 'When',
      sortable: true,
      sortValue: (r) => new Date(r.startTime).getTime(),
      render: (r) => (
        <div>
          <span className="res-cell-primary">{formatDay(r.startTime)}</span>
          <span className="res-cell-secondary res-nums">{formatTimeRange(r.startTime, r.endTime)}</span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: !onSortChange,
      render: (r) => <Badge status={r.status} size="sm" />,
    },
    {
      key: 'actions',
      header: '',
      label: 'Actions',
      align: 'right',
      render: (r) => {
        const actions = reservationActions(r.status);
        if (!actions.length) return <span className="res-text-xs res-text-muted">No actions</span>;
        return (
          <div className="res-table__actions">
            {actions.map((a) => (
              <Button
                key={a.status}
                size="sm"
                variant={a.variant}
                isLoading={busyId === `${r.id}:${a.status}`}
                disabled={Boolean(busyId)}
                onClick={() => onAction?.(r, a.status)}
              >
                {a.label}
              </Button>
            ))}
          </div>
        );
      },
    },
  ];

  return (
    <Table
      columns={columns}
      data={rows}
      isLoading={isLoading}
      keyExtractor={(r) => r.id}
      empty={empty}
      sort={sort}
      onSortChange={onSortChange}
      caption="Reservations"
    />
  );
}
