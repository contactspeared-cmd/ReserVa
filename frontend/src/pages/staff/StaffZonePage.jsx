import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useStaffScope } from '../../context/StaffScopeContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Select } from '../../components/common/Select';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { ErrorState } from '../../components/common/EmptyState';
import { SkeletonRows } from '../../components/common/Skeleton';
import { OccupancyMeter } from '../../components/console/OccupancyMeter';
import { StaffList } from '../../components/console/StaffList';
import { OperatingHoursField, hoursAreValid } from '../../components/console/OperatingHoursField';

export const StaffZonePage = () => {
  const toast = useToast();
  const { scope, zoneId, ready } = useStaffScope();
  const [zone, setZone] = useState(null);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({ operatingHours: '', status: 'open' });
  const [busy, setBusy] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const load = useCallback(async () => {
    if (!ready) return;
    try {
      setError(null);
      const res = await api.getStaffZone(scope);
      setZone(res.zone);
      setForm({ operatingHours: res.zone.operatingHours, status: res.zone.status });
    } catch (err) {
      setError(err.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, zoneId]);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = zone && (form.operatingHours !== zone.operatingHours || form.status !== zone.status);

  const save = async () => {
    setBusy(true);
    try {
      const res = await api.updateStaffZone(form, scope);
      toast.success(res.message);
      setConfirmClose(false);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (!hoursAreValid(form.operatingHours)) return;
    if (form.status === 'closed' && zone.status !== 'closed') setConfirmClose(true);
    else save();
  };

  if (error && !zone) {
    return (
      <div className="res-page">
        <PageHeader title="Zone settings" />
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }

  return (
    <div className="res-page">
      <PageHeader title="Zone settings" description={zone ? `${zone.name} · ${zone.location}` : undefined} actions={zone && <Badge status={zone.status} />} />

      {!zone ? (
        <SkeletonRows rows={3} height={80} />
      ) : (
        <div className="res-grid-2" style={{ alignItems: 'start' }}>
          <Card title="Hours and availability" subtitle="Changes apply to new bookings straight away.">
            <form onSubmit={submit} className="res-stack res-stack--sm">
              <OperatingHoursField value={form.operatingHours} onChange={(v) => setForm({ ...form, operatingHours: v })} />
              <Select
                label="Bookings"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                options={[
                  { value: 'open', label: 'Open: drivers can book' },
                  { value: 'closed', label: 'Closed: pause new bookings' },
                ]}
              />
              <div className="res-cluster">
                <Button type="submit" isLoading={busy} disabled={!dirty || !hoursAreValid(form.operatingHours)}>
                  Save changes
                </Button>
                {dirty && (
                  <Button variant="ghost" onClick={() => setForm({ operatingHours: zone.operatingHours, status: zone.status })}>
                    Discard
                  </Button>
                )}
              </div>
            </form>
          </Card>

          <div className="res-stack">
            <Card title="Bays">
              <OccupancyMeter
                stats={{ total: zone.totalSlots, available: zone.availableSlots, reserved: zone.reservedSlots, occupied: zone.occupiedSlots, maintenance: zone.maintenanceSlots }}
              />
            </Card>
            <Card title="Team">
              <StaffList members={zone.staffMembers} />
            </Card>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmClose}
        onClose={() => setConfirmClose(false)}
        onConfirm={save}
        isLoading={busy}
        variant="danger"
        title={`Close ${zone?.name} to new bookings?`}
        message="Drivers won’t be able to reserve here until you reopen it. Bookings already made are not cancelled."
        confirmLabel="Close zone"
      />
    </div>
  );
};
