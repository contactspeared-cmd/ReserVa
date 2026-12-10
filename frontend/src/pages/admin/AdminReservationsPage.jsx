import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Table } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Modal } from '../../components/common/Modal';
import { Toast } from '../../components/common/Toast';
import { Pagination } from '../../components/common/Pagination';

export const AdminReservationsPage = () => {
  const [reservations, setReservations] = useState([]);
  const [zones, setZones] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [zoneId, setZoneId] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [isExporting, setIsExporting] = useState(false);

  const [selectedRes, setSelectedRes] = useState(null);
  const [newStatus, setNewStatus] = useState('occupied');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [toastType, setToastType] = useState('success');

  const { socket } = useAuth();

  const fetchZones = async () => {
    try {
      const res = await api.getZones();
      setZones(res.zones);
    } catch (err) {
      console.error(err);
    }
  };

  const filterParams = () => ({ search: search.trim(), status, zoneId });

  const fetchReservations = async () => {
    try {
      setIsLoading(true);
      const res = await api.getAdminReservations({ ...filterParams(), page, pageSize: 25 });
      setReservations(res.reservations);
      setPagination(res.pagination || { total: res.reservations.length, totalPages: 1 });
    } catch (err) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to fetch reservations.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchZones();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [status, zoneId]);

  useEffect(() => {
    fetchReservations();
  }, [status, zoneId, page]);

  useEffect(() => {
    if (!socket) return;
    const handleUpdate = () => {
      fetchReservations();
    };
    socket.on('reservation:changed', handleUpdate);
    socket.on('slot:updated', handleUpdate);

    return () => {
      socket.off('reservation:changed', handleUpdate);
      socket.off('slot:updated', handleUpdate);
    };
  }, [socket, status, zoneId, page]);

  const handleStatusUpdate = async () => {
    if (!selectedRes) return;
    setIsSubmitting(true);
    try {
      const res = await api.updateReservationStatus(selectedRes.id, newStatus);
      setToastType('success');
      setToastMessage(res.message);
      setSelectedRes(null);
      await fetchReservations();
    } catch (err) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to update reservation status.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportCsv = async () => {
    setIsExporting(true);
    try {
      await api.exportAdminReservations(filterParams());
      setToastType('success');
      setToastMessage(`Exported ${pagination.total} reservation(s) to CSV.`);
    } catch (err) {
      setToastType('error');
      setToastMessage(err.message || 'Export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>
            Reservations Management
          </h1>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            Monitor all campus parking bookings, time windows, and manually update status
          </p>
        </div>
        <Button
          variant="outline"
          icon="download"
          onClick={handleExportCsv}
          isLoading={isExporting}
          disabled={isLoading || pagination.total === 0}
        >
          Export CSV
        </Button>
      </div>

      <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchReservations();
          }}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}
        >
          <Input
            placeholder="Search reference, user, or plate..."
            leftIcon="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            value={zoneId}
            onChange={(e) => setZoneId(e.target.value)}
            options={[
              { value: 'all', label: 'All Zones' },
              ...zones.map((z) => ({ value: String(z.id), label: z.name })),
            ]}
          />
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'reserved', label: 'Reserved' },
              { value: 'occupied', label: 'Occupied' },
              { value: 'expired', label: 'Expired' },
              { value: 'cancelled', label: 'Cancelled' },
              { value: 'no_show', label: 'No-show' },
            ]}
          />
        </form>
      </div>

      <Table
        isLoading={isLoading}
        columns={[
          {
            key: 'ref',
            header: 'Reference & User',
            render: (r) => (
              <div>
                <span style={{ fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)', display: 'block' }}>
                  {r.referenceCode || `RSV-${String(r.id).padStart(5, '0')}`}
                </span>
                <span style={{ fontWeight: 700, fontSize: '12px', color: 'var(--color-text)', display: 'block' }}>{r.user?.fullName}</span>
                <span style={{ fontSize: '10px', color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>{r.user?.memberType} · {r.user?.email}</span>
              </div>
            ),
          },
          {
            key: 'slot',
            header: 'Zone & Slot',
            render: (r) => (
              <div>
                <span style={{ fontWeight: 800, fontSize: '14px', color: 'var(--color-text)', display: 'block' }}>
                  Slot {r.slot?.slotNumber}
                </span>
                <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{r.slot?.zone?.name}</span>
              </div>
            ),
          },
          {
            key: 'vehicle',
            header: 'Vehicle',
            render: (r) => (
              <div>
                <span style={{ fontWeight: 700, fontSize: '12px', color: 'var(--color-text)', display: 'block' }}>{r.vehicle?.plateNumber}</span>
                <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>
                  {r.vehicle?.model ? `${r.vehicle.model}` : 'Vehicle'} {r.vehicle?.color ? `(${r.vehicle.color})` : ''}
                </span>
              </div>
            ),
          },
          {
            key: 'timeWindow',
            header: 'Time Window',
            render: (r) => {
              const start = new Date(r.startTime);
              const end = new Date(r.endTime);
              return (
                <div style={{ fontSize: '12px' }}>
                  <span style={{ fontWeight: 600, color: '#3F3F46', display: 'block' }}>
                    {start.toLocaleDateString([], { month: 'short', day: 'numeric' })}
                  </span>
                  <span style={{ color: 'var(--color-text-muted)' }}>
                    {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – {end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              );
            },
          },
          {
            key: 'status',
            header: 'Status',
            render: (r) => <Badge status={r.status} />,
          },
          {
            key: 'actions',
            header: 'Action',
            render: (r) =>
              ['reserved', 'occupied'].includes(r.status) ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedRes(r);
                    setNewStatus(r.status === 'reserved' ? 'occupied' : 'expired');
                  }}
                >
                  Change Status
                </Button>
              ) : (
                <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Closed</span>
              ),
          },
        ]}
        data={reservations}
        keyExtractor={(r) => String(r.id)}
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
          {pagination.total} reservation{pagination.total === 1 ? '' : 's'} found
        </span>
        <Pagination currentPage={page} totalPages={pagination.totalPages} onPageChange={setPage} />
      </div>

      {selectedRes && (
        <Modal
          isOpen={!!selectedRes}
          onClose={() => setSelectedRes(null)}
          title={`Update Status: ${selectedRes.referenceCode || `RSV-${String(selectedRes.id).padStart(5, '0')}`}`}
          subtitle={`User: ${selectedRes.user?.fullName} · Slot: ${selectedRes.slot?.slotNumber}`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setSelectedRes(null)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleStatusUpdate} isLoading={isSubmitting}>
                Save Status
              </Button>
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Select
              label="Select New Reservation Status *"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              options={
                selectedRes.status === 'reserved'
                  ? [
                      { value: 'occupied', label: 'Check in (vehicle parked)' },
                      { value: 'cancelled', label: 'Cancel reservation' },
                      { value: 'no_show', label: 'Mark as no-show' },
                    ]
                  : [{ value: 'expired', label: 'Check out (complete & release slot)' }]
              }
            />
            <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', margin: 0 }}>
              Note: Updating status to "Occupied" locks the slot. Updating to "Expired" or "Cancelled" immediately releases the slot back to Available status for other campus users.
            </p>
          </div>
        </Modal>
      )}

      {toastMessage && (
        <Toast
          message={toastMessage}
          type={toastType}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
};
