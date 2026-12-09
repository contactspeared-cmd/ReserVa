import React, { useState, useEffect } from 'react';
import { api, Slot, Zone } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Table } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Toast } from '../../components/common/Toast';
import { ConfirmModal } from '../../components/common/ConfirmModal';

export const AdminSlotsPage: React.FC = () => {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  
  const [search, setSearch] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [editSlot, setEditSlot] = useState<Slot | null>(null);
  const [editSlotNumber, setEditSlotNumber] = useState('');
  const [editVehicleType, setEditVehicleType] = useState<'car' | 'motorcycle' | 'pwd'>('car');
  const [editLayoutRow, setEditLayoutRow] = useState('');
  const [editLayoutCol, setEditLayoutCol] = useState('');
  const [maintenanceTarget, setMaintenanceTarget] = useState<Slot | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Slot | null>(null);
  const [isConfirmingAction, setIsConfirmingAction] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  
  const [singleZoneId, setSingleZoneId] = useState<number>(1);
  const [singleSlotNumber, setSingleSlotNumber] = useState('');
  const [singleVehicleType, setSingleVehicleType] = useState<'car' | 'motorcycle' | 'pwd'>('car');

  
  const [bulkZoneId, setBulkZoneId] = useState<number>(1);
  const [bulkPrefix, setBulkPrefix] = useState('A1');
  const [bulkStart, setBulkStart] = useState(1);
  const [bulkEnd, setBulkEnd] = useState(20);
  const [bulkVehicleType, setBulkVehicleType] = useState<'car' | 'motorcycle' | 'pwd'>('car');

  const fetchZones = async () => {
    try {
      const res = await api.getZones();
      setZones(res.zones);
      if (res.zones.length > 0) {
        setSingleZoneId(res.zones[0].id);
        setBulkZoneId(res.zones[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSlots = async () => {
    try {
      setIsLoading(true);
      const params: any = { limit: 250 };
      if (search.trim()) params.q = search.trim();
      if (selectedZoneId !== 'all') params.zoneId = parseInt(selectedZoneId, 10);
      if (selectedStatus !== 'all') params.status = selectedStatus;

      const res = await api.getSlots(params);
      setSlots(res.data);
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to fetch slots.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchZones();
  }, []);

  useEffect(() => {
    fetchSlots();
  }, [selectedZoneId, selectedStatus]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchSlots();
  };

  const handleCreateSingleSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.createSlot({
        zoneId: singleZoneId,
        slotNumber: singleSlotNumber.toUpperCase().trim(),
        vehicleType: singleVehicleType,
        status: 'available',
      });
      setToastType('success');
      setToastMessage(`Slot ${singleSlotNumber} created.`);
      setIsSingleModalOpen(false);
      setSingleSlotNumber('');
      await fetchSlots();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to create slot.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBulkCreateSlots = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await api.bulkCreateSlots({
        zoneId: bulkZoneId,
        prefix: bulkPrefix.toUpperCase().trim(),
        startNumber: bulkStart,
        endNumber: bulkEnd,
        vehicleType: bulkVehicleType,
      });
      setToastType('success');
      setToastMessage(res.message);
      setIsBulkModalOpen(false);
      await fetchSlots();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Bulk creation failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditModal = (slot: Slot) => {
    setEditSlot(slot);
    setEditSlotNumber(slot.slotNumber);
    setEditVehicleType(slot.vehicleType);
    setEditLayoutRow(slot.layoutRow != null ? String(slot.layoutRow) : '');
    setEditLayoutCol(slot.layoutCol != null ? String(slot.layoutCol) : '');
  };

  const handleSaveEditSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSlot) return;
    setIsSubmitting(true);
    try {
      const payload: {
        slotNumber: string;
        vehicleType: 'car' | 'motorcycle' | 'pwd';
        layoutRow?: number;
        layoutCol?: number;
      } = {
        slotNumber: editSlotNumber.toUpperCase().trim(),
        vehicleType: editVehicleType,
      };
      if (editLayoutRow.trim() !== '' && !Number.isNaN(Number(editLayoutRow))) {
        payload.layoutRow = parseInt(editLayoutRow, 10);
      }
      if (editLayoutCol.trim() !== '' && !Number.isNaN(Number(editLayoutCol))) {
        payload.layoutCol = parseInt(editLayoutCol, 10);
      }

      await api.updateSlot(editSlot.id, payload);
      setToastType('success');
      setToastMessage(`Slot ${payload.slotNumber} updated.`);
      setEditSlot(null);
      await fetchSlots();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to update slot.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmToggleMaintenance = async () => {
    if (!maintenanceTarget) return;
    const newStatus = maintenanceTarget.status === 'maintenance' ? 'available' : 'maintenance';
    setIsConfirmingAction(true);
    try {
      await api.updateSlot(maintenanceTarget.id, { status: newStatus });
      setToastType('success');
      setToastMessage(`Slot ${maintenanceTarget.slotNumber} set to ${newStatus}.`);
      setMaintenanceTarget(null);
      await fetchSlots();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to update slot.');
    } finally {
      setIsConfirmingAction(false);
    }
  };

  const confirmDeleteSlot = async () => {
    if (!deleteTarget) return;
    setIsConfirmingAction(true);
    try {
      await api.deleteSlot(deleteTarget.id);
      setToastType('success');
      setToastMessage(`Slot ${deleteTarget.slotNumber} deleted.`);
      setDeleteTarget(null);
      await fetchSlots();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Cannot delete slot.');
    } finally {
      setIsConfirmingAction(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>Slot Management</h1>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            Configure individual parking slots, run bulk additions, and toggle maintenance status
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Button
            variant="secondary"
            icon="plus"
            onClick={() => setIsSingleModalOpen(true)}
          >
            Add Single Slot
          </Button>
          <Button
            variant="primary"
            icon="grid"
            onClick={() => setIsBulkModalOpen(true)}
          >
            Bulk Create Slots
          </Button>
        </div>
      </div>

      <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
          <Input
            placeholder="Search slot number..."
            leftIcon="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            value={selectedZoneId}
            onChange={(e) => setSelectedZoneId(e.target.value)}
            options={[
              { value: 'all', label: 'All Zones' },
              ...zones.map((z) => ({ value: String(z.id), label: z.name })),
            ]}
          />
          <Select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'available', label: 'Available' },
              { value: 'reserved', label: 'Reserved' },
              { value: 'occupied', label: 'Occupied' },
              { value: 'maintenance', label: 'Maintenance' },
            ]}
          />
        </form>
      </div>

      <Table
        isLoading={isLoading}
        columns={[
          { key: 'slotNumber', header: 'Slot Code' },
          {
            key: 'zone',
            header: 'Zone',
            render: (s) => s.zone?.name || `Zone ${s.zoneId}`,
          },
          {
            key: 'vehicleType',
            header: 'Type',
            render: (s) => (
              <span style={{ textTransform: 'capitalize', fontWeight: 500, fontSize: '12px' }}>
                {s.vehicleType === 'pwd' ? 'Car (PWD ♿)' : s.vehicleType}
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (s) => <Badge status={s.status} />,
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (s) => (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Button
                  variant="outline"
                  size="sm"
                  icon="edit"
                  onClick={() => openEditModal(s)}
                >
                  Edit
                </Button>
                <Button
                  variant={s.status === 'maintenance' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setMaintenanceTarget(s)}
                >
                  {s.status === 'maintenance' ? 'Reactivate' : 'Set Maintenance'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon="trash"
                  style={{ color: 'var(--color-primary)' }}
                  onClick={() => setDeleteTarget(s)}
                >
                  Delete
                </Button>
              </div>
            ),
          },
        ]}
        data={slots}
        keyExtractor={(s) => String(s.id)}
      />

      <Modal
        isOpen={isSingleModalOpen}
        onClose={() => setIsSingleModalOpen(false)}
        title="Add Single Slot"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsSingleModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleCreateSingleSlot} isLoading={isSubmitting}>
              Create Slot
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateSingleSlot} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <Select
            label="Target Zone *"
            value={String(singleZoneId)}
            onChange={(e) => setSingleZoneId(parseInt(e.target.value, 10))}
            options={zones.map((z) => ({ value: String(z.id), label: z.name }))}
          />
          <Input
            label="Slot Number *"
            placeholder="e.g. A1-61"
            value={singleSlotNumber}
            onChange={(e) => setSingleSlotNumber(e.target.value)}
            required
          />
          <Select
            label="Designated Vehicle Type"
            value={singleVehicleType}
            onChange={(e) => setSingleVehicleType(e.target.value as any)}
            options={[
              { value: 'car', label: 'Car (4-Wheel)' },
              { value: 'motorcycle', label: 'Motorcycle' },
              { value: 'pwd', label: 'PWD Designated' },
            ]}
          />
        </form>
      </Modal>

      <Modal
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
        title="Bulk Create Parking Slots"
        subtitle="Generates sequential slots (e.g. A1-01 to A1-30)"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsBulkModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleBulkCreateSlots} isLoading={isSubmitting}>
              Generate Slots
            </Button>
          </>
        }
      >
        <form onSubmit={handleBulkCreateSlots} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <Select
            label="Target Zone *"
            value={String(bulkZoneId)}
            onChange={(e) => setBulkZoneId(parseInt(e.target.value, 10))}
            options={zones.map((z) => ({ value: String(z.id), label: z.name }))}
          />
          <Input
            label="Slot Prefix *"
            placeholder="e.g. A1, A2, B1"
            value={bulkPrefix}
            onChange={(e) => setBulkPrefix(e.target.value)}
            required
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Start Number"
              type="number"
              value={bulkStart}
              onChange={(e) => setBulkStart(parseInt(e.target.value, 10))}
              required
            />
            <Input
              label="End Number"
              type="number"
              value={bulkEnd}
              onChange={(e) => setBulkEnd(parseInt(e.target.value, 10))}
              required
            />
          </div>
          <Select
            label="Vehicle Type"
            value={bulkVehicleType}
            onChange={(e) => setBulkVehicleType(e.target.value as any)}
            options={[
              { value: 'car', label: 'Car' },
              { value: 'motorcycle', label: 'Motorcycle' },
              { value: 'pwd', label: 'PWD Designated' },
            ]}
          />
        </form>
      </Modal>

      
      <Modal
        isOpen={!!editSlot}
        onClose={() => setEditSlot(null)}
        title="Edit Parking Slot"
        subtitle={editSlot ? `${editSlot.zone?.name || `Zone ${editSlot.zoneId}`} · ${editSlot.slotNumber}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditSlot(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSaveEditSlot} isLoading={isSubmitting}>
              Save Changes
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveEditSlot} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <Input
            label="Slot Number *"
            value={editSlotNumber}
            onChange={(e) => setEditSlotNumber(e.target.value)}
            required
          />
          <Select
            label="Designated Vehicle Type"
            value={editVehicleType}
            onChange={(e) => setEditVehicleType(e.target.value as any)}
            options={[
              { value: 'car', label: 'Car (4-Wheel)' },
              { value: 'motorcycle', label: 'Motorcycle' },
              { value: 'pwd', label: 'PWD Designated' },
            ]}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Layout Row"
              type="number"
              placeholder="e.g. 1"
              value={editLayoutRow}
              onChange={(e) => setEditLayoutRow(e.target.value)}
            />
            <Input
              label="Layout Column"
              type="number"
              placeholder="e.g. 1"
              value={editLayoutCol}
              onChange={(e) => setEditLayoutCol(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={!!maintenanceTarget}
        onClose={() => setMaintenanceTarget(null)}
        onConfirm={confirmToggleMaintenance}
        title={maintenanceTarget?.status === 'maintenance' ? 'Reactivate Parking Slot' : 'Set Slot to Maintenance'}
        message={
          <>
            Are you sure you want to {maintenanceTarget?.status === 'maintenance' ? 'reactivate' : 'set to maintenance'} slot <strong>{maintenanceTarget?.slotNumber}</strong>?
          </>
        }
        confirmLabel={maintenanceTarget?.status === 'maintenance' ? 'Reactivate' : 'Set Maintenance'}
        variant={maintenanceTarget?.status === 'maintenance' ? 'primary' : 'danger'}
        isLoading={isConfirmingAction}
      />

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteSlot}
        title="Delete Parking Slot"
        message={
          <>
            Are you sure you want to permanently delete slot <strong>{deleteTarget?.slotNumber}</strong>? This action cannot be undone.
          </>
        }
        confirmLabel="Delete Slot"
        variant="danger"
        isLoading={isConfirmingAction}
      />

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
