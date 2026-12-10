import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Icon } from '../../components/common/Icon';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Toast } from '../../components/common/Toast';

export const StaffZonePage = () => {
  const [zone, setZone] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [operatingHours, setOperatingHours] = useState('');
  const [status, setStatus] = useState('open');
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [toastType, setToastType] = useState('success');

  const fetchZone = async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const res = await api.getStaffZone();
      setZone(res.zone);
      setOperatingHours(res.zone.operatingHours || '');
      setStatus(res.zone.status || 'open');
    } catch (err) {
      setLoadError(err.message || 'Failed to load your assigned zone.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchZone();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await api.updateStaffZone({ operatingHours, status });
      setZone((prev) => ({ ...prev, ...res.zone }));
      setToastType('success');
      setToastMessage(res.message || 'Zone settings updated.');
    } catch (err) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to update zone settings.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {[1, 2].map((n) => (
          <div key={n} style={{ height: '180px', borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', animation: 'res-pulse 1.5s ease-in-out infinite' }} />
        ))}
      </div>
    );
  }

  if (loadError) {
    return (
      <div role="alert" style={{ borderRadius: 'var(--radius-card)', border: '1px solid #FECACA', background: '#FEF2F2', padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', textAlign: 'center' }}>
        <Icon name="warning" size={32} />
        <p style={{ fontSize: '13px', color: '#B91C1C', margin: 0 }}>{loadError}</p>
        <Button variant="primary" onClick={fetchZone}>Retry</Button>
      </div>
    );
  }

  if (!zone) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>Zone Settings</h1>
        <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
          Manage the operational settings of your assigned parking zone
        </p>
      </div>

      <Card
        title={`${zone.name}`}
        subtitle={`${zone.location} · ${zone.totalSlots} slots`}
        headerAction={<Badge status={zone.status === 'open' ? 'Available' : 'Occupied'} />}
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '12px', marginBottom: '20px' }}>
          {[
            { label: 'Available', value: zone.availableSlots, color: 'var(--color-status-available)' },
            { label: 'Reserved', value: zone.reservedSlots, color: 'var(--color-primary)' },
            { label: 'Occupied', value: zone.occupiedSlots, color: 'var(--color-text)' },
            { label: 'Maintenance', value: zone.maintenanceSlots, color: '#B45309' },
          ].map((stat) => (
            <div key={stat.label} style={{ borderRadius: '10px', border: '1px solid #F4F4F5', background: '#FAFAFA', padding: '12px' }}>
              <span style={{ display: 'block', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-text-muted)' }}>{stat.label}</span>
              <span style={{ fontSize: '20px', fontWeight: 900, color: stat.color }}>{stat.value}</span>
            </div>
          ))}
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '14px', borderTop: '1px solid #F4F4F5', paddingTop: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <Input
              label="Operating Hours"
              placeholder="e.g. 05:30 - 21:00"
              helperText="Format: open - close (24-hour)"
              value={operatingHours}
              onChange={(e) => setOperatingHours(e.target.value)}
            />
            <Select
              label="Zone Status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={[
                { value: 'open', label: 'Open (accepting bookings)' },
                { value: 'closed', label: 'Closed (no bookings)' },
              ]}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button type="submit" variant="primary" icon="check" isLoading={isSaving}>
              Save Zone Settings
            </Button>
          </div>
        </form>
      </Card>

      <Card title="Staff Assigned to This Zone" subtitle="Accounts with management access to this parking area">
        {zone.staffMembers.length === 0 ? (
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>No staff assigned yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {zone.staffMembers.map((member) => (
              <div key={member.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: '10px', border: '1px solid #F4F4F5', padding: '10px 12px', fontSize: '12px' }}>
                <span style={{ fontWeight: 700, color: 'var(--color-text)' }}>{member.fullName}</span>
                <span style={{ color: 'var(--color-text-muted)' }}>{member.email}</span>
                <Badge status={member.status === 'active' ? 'Verified' : 'Rejected'} />
              </div>
            ))}
          </div>
        )}
      </Card>

      {toastMessage && (
        <Toast message={toastMessage} type={toastType} onClose={() => setToastMessage(null)} />
      )}
    </div>
  );
};
