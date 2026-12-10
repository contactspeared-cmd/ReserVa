import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { PageHeader } from '../../components/common/PageHeader';
import { ErrorState, EmptyState } from '../../components/common/EmptyState';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { SlotsTable } from '../../components/console/SlotsTable';
import { SlotFilters } from '../../components/console/SlotFilters';
import { OccupancyMeter } from '../../components/console/OccupancyMeter';
import { useStaffScope } from '../../context/StaffScopeContext';
import { useToast } from '../../context/ToastContext';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';

const INITIAL = { search: '', status: 'all', vehicleType: 'all' };

function countByStatus(slots) {
  const stats = { total: slots.length, available: 0, reserved: 0, occupied: 0, maintenance: 0 };
  slots.forEach((s) => {
    if (s.status in stats) stats[s.status] += 1;
  });
  return stats;
}

export const StaffSlotsPage = () => {
  const toast = useToast();
  const { scope, zoneId, ready } = useStaffScope();
  const [filters, setFilters] = useState(INITIAL);
  const search = useDebouncedValue(filters.search.trim(), 300);
  const [slots, setSlots] = useState([]);
  const [allSlots, setAllSlots] = useState([]);
  const [zone, setZone] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [target, setTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(
    async ({ quiet } = {}) => {
      if (!ready) return;
      if (!quiet) setIsLoading(true);
      try {
        setError(null);
        const [filtered, everything] = await Promise.all([
          api.getStaffSlots({ ...scope, status: filters.status, vehicleType: filters.vehicleType, search }),
          api.getStaffSlots(scope),
        ]);
        setSlots(filtered.slots);
        setAllSlots(everything.slots);
        setZone(filtered.zone);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, zoneId, filters.status, filters.vehicleType, search]
  );

  useEffect(() => {
    load();
  }, [load]);
  useLiveRefresh(['slot:updated', 'reservation:changed'], () => load({ quiet: true }));

  const toggle = async () => {
    const slot = target;
    const next = slot.status === 'maintenance' ? 'available' : 'maintenance';
    setBusyId(slot.id);
    try {
      const res = await api.updateStaffSlot(slot.id, { status: next }, scope);
      toast.success(res.message);
      setTarget(null);
      await load({ quiet: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const hasFilters = filters.search || filters.status !== 'all' || filters.vehicleType !== 'all';

  return (
    <div className="res-page">
      <PageHeader
        title="Slots"
        description={zone ? `${zone.name}. Close a bay for maintenance when it can't be used; reopen it when it's clear.` : 'Bays in your zone.'}
      />

      {allSlots.length > 0 && <OccupancyMeter stats={countByStatus(allSlots)} />}

      <SlotFilters filters={filters} onChange={setFilters} />

      {error ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : (
        <SlotsTable
          pageSize={20}
          rows={slots}
          isLoading={isLoading}
          busyId={busyId}
          onToggleMaintenance={setTarget}
          empty={
            <EmptyState
              icon="car"
              title={hasFilters ? 'No slots match these filters' : 'This zone has no slots yet'}
              description={hasFilters ? 'Clear the filters to see every bay.' : 'An administrator adds slots from the Slots page.'}
              actionLabel={hasFilters ? 'Clear filters' : undefined}
              onAction={() => setFilters(INITIAL)}
            />
          }
        />
      )}

      <ConfirmModal
        isOpen={Boolean(target)}
        onClose={() => setTarget(null)}
        onConfirm={toggle}
        isLoading={Boolean(busyId)}
        title={target?.status === 'maintenance' ? `Reopen slot ${target?.slotNumber}?` : `Close slot ${target?.slotNumber} for maintenance?`}
        message={
          target?.status === 'maintenance'
            ? 'Drivers will be able to book this bay again.'
            : 'Drivers won’t be able to book this bay until you reopen it.'
        }
        confirmLabel={target?.status === 'maintenance' ? 'Reopen slot' : 'Close for maintenance'}
      />
    </div>
  );
};
