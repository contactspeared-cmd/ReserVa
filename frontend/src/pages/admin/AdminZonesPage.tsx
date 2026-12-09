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
import { ConfirmModal } from '../../components/common/ConfirmModal';

export const AdminZonesPage: React.FC = () => {
  const [zones, setZones] = useState<Zone[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editZone, setEditZone] = useState<Zone | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  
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

  const confirmDeleteZone = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await api.deleteZone(deleteTarget.id);
      setToastType('success');
      setToastMessage(res.message);
      setDeleteTarget(null);
      await fetchZones();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Cannot delete zone.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>Zone Management</h1>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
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
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
          {[1, 2].map((n) => (
            <div key={n} style={{ height: '192px', borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '24px', animation: 'res-pulse 1.5s ease-in-out infinite' }} />
          ))}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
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
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', paddingTop: '8px', fontSize: '12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', padding: '12px', borderRadius: '12px', background: '#FAFAFA' }}>
                  <div>
                    <span style={{ color: 'var(--color-text-muted)', display: 'block' }}>Total Capacity</span>
                    <span style={{ fontSize: '16px', fontWeight: 900, color: 'var(--color-text)' }}>{z.capacity} slots</span>
                  </div>
                  <div>
                    <span style={{ color: 'var(--color-text-muted)', display: 'block' }}>Vehicle Types</span>
                    <span style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-text)', textTransform: 'capitalize' }}>{z.allowedVehicleType}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0', borderBottom: '1px solid #F4F4F5' }}>
                  <span style={{ color: 'var(--color-text-muted)' }}>Operating Schedule:</span>
                  <span style={{ fontWeight: 600, color: '#3F3F46' }}>{z.operatingHours}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0', borderBottom: '1px solid #F4F4F5' }}>
                  <span style={{ color: 'var(--color-text-muted)' }}>Available Slots Now:</span>
                  <span style={{ fontWeight: 700, color: '#15803D' }}>{z.availableSlots ?? 0}</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', paddingTop: '12px' }}>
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
                    style={{ color: 'var(--color-primary)' }}
                    onClick={() => setDeleteTarget({ id: z.id, name: z.name })}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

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
        <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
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
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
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
        <form onSubmit={handleCreateZone} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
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
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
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

      
      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteZone}
        title="Delete Parking Zone"
        message={
          <>
            Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? This action is permanent and will cascade-delete all associated parking slots and related zone data.
          </>
        }
        confirmLabel="Delete Zone"
        variant="danger"
        isLoading={isDeleting}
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
