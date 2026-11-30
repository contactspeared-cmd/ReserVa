import React, { useState, useEffect } from 'react';
import { api, Zone } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Toast } from '../../components/common/Toast';
import { Icon } from '../../components/common/Icon';

export const AdminZonesPage: React.FC = () => {
  const [zones, setZones] = useState<Zone[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editZone, setEditZone] = useState<Zone | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  // Form states
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [capacity, setCapacity] = useState(100);
  const [allowedVehicleType, setAllowedVehicleType] = useState<'car' | 'motorcycle' | 'mixed'>('mixed');
  const [operatingHours, setOperatingHours] = useState('05:30 - 21:00');
  const [status, setStatus] = useState<'open' | 'closed'>('open');

  const fetchZones = async () => {
    try {
      setIsLoading(true);
      const res = await api.getZones();
      setZones(res.zones);
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to fetch zones.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchZones();
  }, []);

  const openEditModal = (z: Zone) => {
    setEditZone(z);
    setName(z.name);
    setLocation(z.location);
    setCapacity(z.capacity);
    setAllowedVehicleType(z.allowedVehicleType);
    setOperatingHours(z.operatingHours);
    setStatus(z.status);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editZone) return;
    setIsSubmitting(true);
    try {
      await api.updateZone(editZone.id, {
        name,
        location,
        capacity,
        allowedVehicleType,
        operatingHours,
        status,
      });
      setToastType('success');
      setToastMessage('Zone updated successfully.');
      setEditZone(null);
      await fetchZones();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to update zone.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.createZone({
        name,
        location,
        capacity,
        allowedVehicleType,
        operatingHours,
        status,
      });
      setToastType('success');
      setToastMessage('Zone created successfully.');
      setIsCreateModalOpen(false);
      await fetchZones();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to create zone.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteZone = async (id: number, zoneName: string) => {
    if (!window.confirm(`Are you sure you want to delete "${zoneName}"? This will delete all associated slots.`)) {
      return;
    }

    try {
      const res = await api.deleteZone(id);
      setToastType('success');
      setToastMessage(res.message);
      await fetchZones();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Cannot delete zone.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Zone Management</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Configure campus parking zone parameters, capacities, and operating hours
          </p>
        </div>
        <Button
          variant="primary"
          icon="plus"
          onClick={() => {
            setName('');
            setLocation('');
            setCapacity(100);
            setIsCreateModalOpen(true);
          }}
        >
          Add New Zone
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((n) => (
            <div key={n} className="h-48 rounded-2xl border border-zinc-200 bg-white p-6 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {zones.map((z) => (
            <Card
              key={z.id}
              title={z.name}
              subtitle={z.location}
              headerAction={
                <Badge
                  status={z.status === 'open' ? 'Available' : 'Maintenance'}
                />
              }
            >
              <div className="space-y-3 pt-2 text-xs">
                <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-zinc-50">
                  <div>
                    <span className="text-zinc-400 block">Total Capacity</span>
                    <span className="text-base font-black text-zinc-900">{z.capacity} slots</span>
                  </div>
                  <div>
                    <span className="text-zinc-400 block">Vehicle Types</span>
                    <span className="text-base font-bold text-zinc-900 capitalize">{z.allowedVehicleType}</span>
                  </div>
                </div>

                <div className="flex justify-between items-center py-1 border-b border-zinc-100">
                  <span className="text-zinc-500">Operating Schedule:</span>
                  <span className="font-semibold text-zinc-800">{z.operatingHours}</span>
                </div>

                <div className="flex justify-between items-center py-1 border-b border-zinc-100">
                  <span className="text-zinc-500">Available Slots Now:</span>
                  <span className="font-bold text-emerald-700">{z.availableSlots ?? 0}</span>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    icon="edit"
                    onClick={() => openEditModal(z)}
                  >
                    Edit Zone
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon="trash"
                    className="text-red-600 hover:bg-red-50"
                    onClick={() => handleDeleteZone(z.id, z.name)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Edit Zone Modal */}
      <Modal
        isOpen={!!editZone}
        onClose={() => setEditZone(null)}
        title="Edit Parking Zone"
        subtitle={editZone?.name}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditZone(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSaveEdit} isLoading={isSubmitting}>
              Save Changes
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveEdit} className="space-y-3.5">
          <Input
            label="Zone Name *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Location *"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Capacity (Slots)"
              type="number"
              value={capacity}
              onChange={(e) => setCapacity(parseInt(e.target.value, 10))}
              required
            />
            <Select
              label="Allowed Vehicles"
              value={allowedVehicleType}
              onChange={(e) => setAllowedVehicleType(e.target.value as any)}
              options={[
                { value: 'mixed', label: 'Mixed (Cars & Motorcycles)' },
                { value: 'car', label: 'Cars Only' },
                { value: 'motorcycle', label: 'Motorcycles Only' },
              ]}
            />
          </div>
          <Input
            label="Operating Hours"
            value={operatingHours}
            onChange={(e) => setOperatingHours(e.target.value)}
            placeholder="e.g. 05:30 - 21:00"
          />
          <Select
            label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value as any)}
            options={[
              { value: 'open', label: 'Open' },
              { value: 'closed', label: 'Closed / Under Maintenance' },
            ]}
          />
        </form>
      </Modal>

      {/* Create Zone Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create New Parking Zone"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleCreateZone} isLoading={isSubmitting}>
              Create Zone
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateZone} className="space-y-3.5">
          <Input
            label="Zone Name *"
            placeholder="e.g. Campus C Parking"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Location *"
            placeholder="e.g. Normal Road Entrance"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Capacity"
              type="number"
              value={capacity}
              onChange={(e) => setCapacity(parseInt(e.target.value, 10))}
              required
            />
            <Select
              label="Allowed Vehicles"
              value={allowedVehicleType}
              onChange={(e) => setAllowedVehicleType(e.target.value as any)}
              options={[
                { value: 'mixed', label: 'Mixed' },
                { value: 'car', label: 'Cars Only' },
                { value: 'motorcycle', label: 'Motorcycles Only' },
              ]}
            />
          </div>
          <Input
            label="Operating Hours"
            value={operatingHours}
            onChange={(e) => setOperatingHours(e.target.value)}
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
