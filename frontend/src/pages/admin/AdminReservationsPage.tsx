import React, { useState, useEffect } from 'react';
import { api, Reservation, Zone } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Table } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Modal } from '../../components/common/Modal';
import { Toast } from '../../components/common/Toast';

export const AdminReservationsPage: React.FC = () => {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [zoneId, setZoneId] = useState('all');

  
  const [selectedRes, setSelectedRes] = useState<Reservation | null>(null);
  const [newStatus, setNewStatus] = useState<string>('occupied');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  const { socket } = useAuth();

  const fetchZones = async () => {
    try {
      const res = await api.getZones();
      setZones(res.zones);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchReservations = async () => {
    try {
      setIsLoading(true);
      const params: any = {};
      if (search.trim()) params.search = search.trim();
      if (status !== 'all') params.status = status;
      if (zoneId !== 'all') params.zoneId = zoneId;

      const res = await api.getAdminReservations(params);
      setReservations(res.reservations);
    } catch (err: any) {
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
    fetchReservations();
  }, [status, zoneId]);

  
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
  }, [socket, status, zoneId]);

  const handleStatusUpdate = async () => {
    if (!selectedRes) return;
    setIsSubmitting(true);
    try {
      const res = await api.updateReservationStatus(selectedRes.id, newStatus);
      setToastType('success');
      setToastMessage(res.message);
      setSelectedRes(null);
      await fetchReservations();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to update reservation status.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    if (reservations.length === 0) {
      setToastType('error');
      setToastMessage('No reservations to export.');
      return;
    }

    const escapeCsv = (val: unknown) => {
      const str = val == null ? '' : String(val);
      if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = [
      'Reference Code',
      'User Name',
      'Email',
      'Member Type',
      'Zone',
      'Slot Number',
      'Vehicle Plate',
      'Vehicle Model',
      'Start Time',
      'End Time',
      'Status',
      'Created At',
    ];

    const rows = reservations.map((r) => [
      r.referenceCode || `RSV-${String(r.id).padStart(5, '0')}`,
      r.user?.fullName || '',
      r.user?.email || '',
      r.user?.memberType || '',
      r.slot?.zone?.name || '',
      r.slot?.slotNumber || '',
      r.vehicle?.plateNumber || '',
      r.vehicle?.model || '',
      new Date(r.startTime).toISOString(),
      new Date(r.endTime).toISOString(),
      r.status,
      new Date(r.createdAt).toISOString(),
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(','))
      .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reservations-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setToastType('success');
    setToastMessage(`Exported ${reservations.length} reservation(s) to CSV.`);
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
          disabled={isLoading || reservations.length === 0}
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
            render: (r) => (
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
            ),
          },
        ]}
        data={reservations}
        keyExtractor={(r) => String(r.id)}
      />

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
              options={[
                { value: 'reserved', label: 'Reserved (Pending Arrival)' },
                { value: 'occupied', label: 'Occupied (Vehicle Parked)' },
                { value: 'expired', label: 'Expired (Released)' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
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
