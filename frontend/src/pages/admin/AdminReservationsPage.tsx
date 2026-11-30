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

  // Filters
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [zoneId, setZoneId] = useState('all');

  // Modals & Action States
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

  // Real-time socket sync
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Reservations Management
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Monitor all campus parking bookings, time windows, and manually update status
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchReservations();
          }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3"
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

      {/* Reservations Table */}
      <Table
        isLoading={isLoading}
        columns={[
          {
            key: 'ref',
            header: 'Reference & User',
            render: (r) => (
              <div>
                <span className="font-mono text-xs font-bold text-[#A6192E] block">
                  RSV-{String(r.id).padStart(5, '0')}
                </span>
                <span className="font-bold text-xs text-zinc-900 block">{r.user?.fullName}</span>
                <span className="text-[10px] text-zinc-500 capitalize">{r.user?.memberType} · {r.user?.email}</span>
              </div>
            ),
          },
          {
            key: 'slot',
            header: 'Zone & Slot',
            render: (r) => (
              <div>
                <span className="font-extrabold text-sm text-zinc-900 block">
                  Slot {r.slot?.slotNumber}
                </span>
                <span className="text-xs text-zinc-500">{r.slot?.zone?.name}</span>
              </div>
            ),
          },
          {
            key: 'vehicle',
            header: 'Vehicle',
            render: (r) => (
              <div>
                <span className="font-bold text-xs text-zinc-900 block">{r.vehicle?.plateNumber}</span>
                <span className="text-[11px] text-zinc-500 capitalize">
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
                <div className="text-xs">
                  <span className="font-semibold text-zinc-800 block">
                    {start.toLocaleDateString([], { month: 'short', day: 'numeric' })}
                  </span>
                  <span className="text-zinc-500">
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

      {/* Change Status Modal */}
      {selectedRes && (
        <Modal
          isOpen={!!selectedRes}
          onClose={() => setSelectedRes(null)}
          title={`Update Status: RSV-${String(selectedRes.id).padStart(5, '0')}`}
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
          <div className="space-y-4">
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
            <p className="text-xs text-zinc-500">
              Note: Updating status to "Occupied" locks the slot. Updating to "Expired" or "Cancelled" immediately releases the slot back to Available status for other campus users.
            </p>
          </div>
        </Modal>
      )}

      {/* Toast */}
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
