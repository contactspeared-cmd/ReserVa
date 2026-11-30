import React, { useState, useEffect } from 'react';
import { api, Slot, Zone } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Table } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Toast } from '../../components/common/Toast';

export const AdminSlotsPage: React.FC = () => {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  // Filters
  const [search, setSearch] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Modals
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [editSlot, setEditSlot] = useState<Slot | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Single Slot Form
  const [singleZoneId, setSingleZoneId] = useState<number>(1);
  const [singleSlotNumber, setSingleSlotNumber] = useState('');
  const [singleVehicleType, setSingleVehicleType] = useState<'car' | 'motorcycle' | 'pwd'>('car');

  // Bulk Slot Form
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

  const handleToggleMaintenance = async (slot: Slot) => {
    const newStatus = slot.status === 'maintenance' ? 'available' : 'maintenance';
    try {
      await api.updateSlot(slot.id, { status: newStatus });
      setToastType('success');
      setToastMessage(`Slot ${slot.slotNumber} set to ${newStatus}.`);
      await fetchSlots();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to update slot.');
    }
  };

  const handleDeleteSlot = async (slot: Slot) => {
    if (!window.confirm(`Delete slot ${slot.slotNumber}?`)) return;
    try {
      await api.deleteSlot(slot.id);
      setToastType('success');
      setToastMessage(`Slot ${slot.slotNumber} deleted.`);
      await fetchSlots();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Cannot delete slot.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Slot Management</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Configure individual parking slots, run bulk additions, and toggle maintenance status
          </p>
        </div>
        <div className="flex items-center gap-2">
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

      {/* Filters */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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

      {/* Slots Table */}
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
              <span className="capitalize font-medium text-xs">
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
              <div className="flex items-center gap-2">
                <Button
                  variant={s.status === 'maintenance' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => handleToggleMaintenance(s)}
                >
                  {s.status === 'maintenance' ? 'Reactivate' : 'Set Maintenance'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon="trash"
                  className="text-red-600 hover:bg-red-50"
                  onClick={() => handleDeleteSlot(s)}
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

      {/* Single Add Modal */}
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
        <form onSubmit={handleCreateSingleSlot} className="space-y-3.5">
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

      {/* Bulk Add Modal */}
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
        <form onSubmit={handleBulkCreateSlots} className="space-y-3.5">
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
          <div className="grid grid-cols-2 gap-3">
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
