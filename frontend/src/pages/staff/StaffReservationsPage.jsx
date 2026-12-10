import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { Table } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Icon } from '../../components/common/Icon';
import { Toast } from '../../components/common/Toast';
import { ConfirmModal } from '../../components/common/ConfirmModal';

const ACTION_LABELS = {
  occupied: { title: 'Check In Reservation', label: 'Check In', variant: 'primary', confirm: 'Check in this reservation and mark the slot as occupied?' },
  expired: { title: 'Check Out Reservation', label: 'Check Out', variant: 'primary', confirm: 'Check out this reservation? The slot will be released.' },
  cancelled: { title: 'Cancel Reservation', label: 'Cancel Booking', variant: 'danger', confirm: 'Cancel this reservation? The slot will be released to other users.' },
};

export const StaffReservationsPage = () => {
  const [reservations, setReservations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [date, setDate] = useState('');

  const [pendingAction, setPendingAction] = useState(null); // { reservation, status }
  const [isUpdating, setIsUpdating] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [toastType, setToastType] = useState('success');

  const fetchReservations = async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const params = {};
      if (status !== 'all') params.status = status;
      if (search.trim()) params.search = search.trim();
      if (date) params.date = date;
      const res = await api.getStaffReservations(params);
      setReservations(res.reservations);
    } catch (err) {
      setLoadError(err.message || 'Failed to load reservations for your zone.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReservations();
  }, [status, date]);

  const confirmAction = async () => {
    if (!pendingAction) return;
    setIsUpdating(true);
    try {
      const res = await api.updateStaffReservationStatus(pendingAction.reservation.id, pendingAction.status);
      setToastType('success');
      setToastMessage(res.message);
      setPendingAction(null);
      await fetchReservations();
    } catch (err) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to update reservation.');
    } finally {
      setIsUpdating(false);
    }
  };

  const renderActions = (r) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
      {r.status === 'reserved' && (
        <Button variant="primary" size="sm" onClick={() => setPendingAction({ reservation: r, status: 'occupied' })}>
          Check In
        </Button>
      )}
      {r.status === 'occupied' && (
        <Button variant="primary" size="sm" onClick={() => setPendingAction({ reservation: r, status: 'expired' })}>
          Check Out
        </Button>
      )}
      {r.status === 'reserved' && (
        <Button variant="danger" size="sm" onClick={() => setPendingAction({ reservation: r, status: 'cancelled' })}>
          Cancel
        </Button>
      )}
      {!['reserved', 'occupied'].includes(r.status) && (
        <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>No actions</span>
      )}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>Zone Reservations</h1>
        <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
          Check in arrivals, check out parked vehicles, and manage bookings in your assigned zone
        </p>
      </div>

      <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchReservations();
          }}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}
        >
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <div style={{ position: 'absolute', left: '12px', color: 'var(--color-text-muted)', display: 'flex', pointerEvents: 'none' }}>
              <Icon name="search" size={16} />
            </div>
            <input
              type="search"
              className="res-input-field"
              placeholder="Search reference, user, plate, or slot..."
              aria-label="Search reservations"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: '36px' }}
            />
          </div>

          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <select className="res-select-field" aria-label="Filter reservations by status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="reserved">Reserved</option>
              <option value="occupied">Occupied</option>
              <option value="expired">Expired</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <div style={{ position: 'absolute', right: '12px', pointerEvents: 'none', color: 'var(--color-text-muted)', display: 'flex' }}>
              <Icon name="chevronDown" size={16} />
            </div>
          </div>

          <input
            type="date"
            className="res-input-field"
            aria-label="Filter reservations by date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </form>
      </div>

      {loadError && (
        <div role="alert" style={{ borderRadius: '12px', border: '1px solid #FECDD3', background: 'var(--color-primary-tint)', padding: '12px 16px', fontSize: '12px', color: 'var(--color-primary-dark)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Icon name="warning" size={16} />
            <span>{loadError}</span>
          </span>
          <Button variant="outline" size="sm" onClick={fetchReservations}>Retry</Button>
        </div>
      )}

      <Table
        isLoading={isLoading}
        columns={[
          {
            key: 'reference',
            header: 'Reference / User',
            render: (r) => (
              <div>
                <span style={{ fontWeight: 700, fontSize: '12px', fontFamily: 'monospace', color: 'var(--color-primary)', display: 'block' }}>
                  {r.referenceCode}
                </span>
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text)' }}>{r.user?.fullName}</span>
                <span style={{ display: 'block', fontSize: '11px', color: 'var(--color-text-muted)' }}>{r.user?.email}</span>
              </div>
            ),
          },
          {
            key: 'vehicle',
            header: 'Vehicle / Slot',
            render: (r) => (
              <div style={{ fontSize: '12px' }}>
                <span style={{ fontWeight: 700, color: 'var(--color-text)', display: 'block' }}>{r.vehicle?.plateNumber}</span>
                <span style={{ color: 'var(--color-text-muted)' }}>
                  {r.vehicle?.model || r.vehicle?.type} · Slot {r.slot?.slotNumber}
                </span>
              </div>
            ),
          },
          {
            key: 'window',
            header: 'Time Window',
            render: (r) => (
              <div style={{ fontSize: '12px', color: 'var(--color-text)' }}>
                <span style={{ display: 'block', fontWeight: 600 }}>
                  {new Date(r.startTime).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                </span>
                <span style={{ color: 'var(--color-text-muted)' }}>
                  {new Date(r.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – {new Date(r.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ),
          },
          { key: 'status', header: 'Status', render: (r) => <Badge status={r.status} /> },
          { key: 'actions', header: 'Actions', render: renderActions },
        ]}
        data={reservations}
        keyExtractor={(r) => String(r.id)}
        emptyMessage="No reservations matched your filters."
      />

      <ConfirmModal
        isOpen={!!pendingAction}
        onClose={() => setPendingAction(null)}
        onConfirm={confirmAction}
        title={pendingAction ? ACTION_LABELS[pendingAction.status].title : ''}
        message={
          pendingAction ? (
            <>
              {ACTION_LABELS[pendingAction.status].confirm}{' '}
              <strong>{pendingAction.reservation.referenceCode}</strong> ({pendingAction.reservation.vehicle?.plateNumber} · Slot {pendingAction.reservation.slot?.slotNumber})
            </>
          ) : null
        }
        confirmLabel={pendingAction ? ACTION_LABELS[pendingAction.status].label : 'Confirm'}
        variant={pendingAction ? ACTION_LABELS[pendingAction.status].variant : 'primary'}
        isLoading={isUpdating}
      />

      {toastMessage && (
        <Toast message={toastMessage} type={toastType} onClose={() => setToastMessage(null)} />
      )}
    </div>
  );
};
