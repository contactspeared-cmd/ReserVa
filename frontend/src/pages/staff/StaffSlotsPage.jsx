import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { Table } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Icon } from '../../components/common/Icon';
import { Toast } from '../../components/common/Toast';
import { ConfirmModal } from '../../components/common/ConfirmModal';

export const StaffSlotsPage = () => {
  const [slots, setSlots] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [vehicleType, setVehicleType] = useState('all');

  const [targetSlot, setTargetSlot] = useState(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [toastType, setToastType] = useState('success');

  const fetchSlots = async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (status !== 'all') params.status = status;
      if (vehicleType !== 'all') params.vehicleType = vehicleType;
      const res = await api.getStaffSlots(params);
      setSlots(res.slots);
    } catch (err) {
      setLoadError(err.message || 'Failed to load slots for your zone.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSlots();
  }, [status, vehicleType]);

  const confirmToggleSlot = async () => {
    if (!targetSlot) return;
    const nextStatus = targetSlot.status === 'maintenance' ? 'available' : 'maintenance';
    setIsUpdating(true);
    try {
      const res = await api.updateStaffSlot(targetSlot.id, { status: nextStatus });
      setToastType('success');
      setToastMessage(res.message);
      setTargetSlot(null);
      await fetchSlots();
    } catch (err) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to update slot.');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>Slot Management</h1>
        <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
          Monitor and update the slots in your assigned parking zone
        </p>
      </div>

      <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchSlots();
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
              placeholder="Search slot number..."
              aria-label="Search slots"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: '36px' }}
            />
          </div>

          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <select className="res-select-field" aria-label="Filter slots by status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="available">Available</option>
              <option value="reserved">Reserved</option>
              <option value="occupied">Occupied</option>
              <option value="maintenance">Maintenance</option>
            </select>
            <div style={{ position: 'absolute', right: '12px', pointerEvents: 'none', color: 'var(--color-text-muted)', display: 'flex' }}>
              <Icon name="chevronDown" size={16} />
            </div>
          </div>

          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <select className="res-select-field" aria-label="Filter slots by vehicle type" value={vehicleType} onChange={(e) => setVehicleType(e.target.value)}>
              <option value="all">All Vehicle Types</option>
              <option value="car">Car</option>
              <option value="motorcycle">Motorcycle</option>
              <option value="pwd">PWD Designated</option>
            </select>
            <div style={{ position: 'absolute', right: '12px', pointerEvents: 'none', color: 'var(--color-text-muted)', display: 'flex' }}>
              <Icon name="chevronDown" size={16} />
            </div>
          </div>
        </form>
      </div>

      {loadError && (
        <div role="alert" style={{ borderRadius: '12px', border: '1px solid #FECDD3', background: 'var(--color-primary-tint)', padding: '12px 16px', fontSize: '12px', color: 'var(--color-primary-dark)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Icon name="warning" size={16} />
            <span>{loadError}</span>
          </span>
          <Button variant="outline" size="sm" onClick={fetchSlots}>Retry</Button>
        </div>
      )}

      <Table
        isLoading={isLoading}
        columns={[
          { key: 'slotNumber', header: 'Slot Number' },
          {
            key: 'vehicleType',
            header: 'Designated Type',
            render: (s) => (
              <span style={{ textTransform: 'capitalize', fontWeight: 500 }}>
                {s.vehicleType === 'pwd' ? 'Car (PWD ♿)' : s.vehicleType}
              </span>
            ),
          },
          { key: 'status', header: 'Live Status', render: (s) => <Badge status={s.status} /> },
          {
            key: 'actions',
            header: 'Maintenance Control',
            render: (s) => (
              <Button
                variant={s.status === 'maintenance' ? 'primary' : 'outline'}
                size="sm"
                icon={s.status === 'maintenance' ? 'check' : 'warning'}
                onClick={() => setTargetSlot(s)}
              >
                {s.status === 'maintenance' ? 'Restore to Available' : 'Set Maintenance'}
              </Button>
            ),
          },
        ]}
        data={slots}
        keyExtractor={(s) => String(s.id)}
        emptyMessage="No slots matched your filters."
      />

      <ConfirmModal
        isOpen={!!targetSlot}
        onClose={() => setTargetSlot(null)}
        onConfirm={confirmToggleSlot}
        title={targetSlot?.status === 'maintenance' ? 'Restore Slot' : 'Set Slot to Maintenance'}
        message={
          targetSlot?.status === 'maintenance'
            ? <>Restore slot <strong>{targetSlot?.slotNumber}</strong> to the available pool?</>
            : <>Take slot <strong>{targetSlot?.slotNumber}</strong> out of service for maintenance? It cannot be booked until restored.</>
        }
        confirmLabel={targetSlot?.status === 'maintenance' ? 'Restore Slot' : 'Set Maintenance'}
        variant={targetSlot?.status === 'maintenance' ? 'primary' : 'danger'}
        isLoading={isUpdating}
      />

      {toastMessage && (
        <Toast message={toastMessage} type={toastType} onClose={() => setToastMessage(null)} />
      )}
    </div>
  );
};
