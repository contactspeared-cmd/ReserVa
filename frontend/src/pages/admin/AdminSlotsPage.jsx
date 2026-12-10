import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Pagination } from '../../components/common/Pagination';
import { ErrorState, EmptyState } from '../../components/common/EmptyState';
import { SlotsTable } from '../../components/console/SlotsTable';
import { SlotFilters } from '../../components/console/SlotFilters';
import { useToast } from '../../context/ToastContext';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';

const PAGE_SIZE = 50;
const INITIAL_FILTERS = { search: '', zoneId: 'all', status: 'all', vehicleType: 'all' };
const TYPE_OPTIONS = [
  { value: 'car', label: 'Car' },
  { value: 'motorcycle', label: 'Motorcycle' },
  { value: 'pwd', label: 'PWD (accessible)' },
];

const blankSingle = (zoneId) => ({ zoneId, slotNumber: '', vehicleType: 'car', status: 'available', layoutRow: '', layoutCol: '' });
const blankBulk = (zoneId) => ({ zoneId, prefix: '', startNumber: '1', endNumber: '10', vehicleType: 'car' });

function SlotForm({ form, setForm, zones, errors = {}, mode }) {
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  return (
    <div className="res-stack res-stack--sm">
      {mode !== 'edit' && (
        <Select label="Zone" value={form.zoneId} onChange={set('zoneId')} options={zones.map((z) => ({ value: String(z.id), label: z.name }))} />
      )}
      {mode === 'bulk' ? (
        <>
          <Input label="Code prefix" value={form.prefix} onChange={(e) => setForm({ ...form, prefix: e.target.value.toUpperCase() })} placeholder="A1" error={errors.prefix} helperText="Slots are named PREFIX-01, PREFIX-02, …" required />
          <div className="res-grid-2" style={{ gap: 'var(--space-3)' }}>
            <Input label="From number" type="number" min="1" value={form.startNumber} onChange={set('startNumber')} error={errors.range} required />
            <Input label="To number" type="number" min="1" value={form.endNumber} onChange={set('endNumber')} required />
          </div>
        </>
      ) : (
        <Input label="Slot code" value={form.slotNumber} onChange={(e) => setForm({ ...form, slotNumber: e.target.value.toUpperCase() })} placeholder="A1-07" error={errors.slotNumber} required />
      )}
      <Select label="Vehicle type" value={form.vehicleType} onChange={set('vehicleType')} options={TYPE_OPTIONS} />
      {mode !== 'bulk' && (
        <div className="res-grid-2" style={{ gap: 'var(--space-3)' }}>
          <Input label="Row on map" type="number" min="1" optional value={form.layoutRow} onChange={set('layoutRow')} />
          <Input label="Column on map" type="number" min="1" optional value={form.layoutCol} onChange={set('layoutCol')} />
        </div>
      )}
    </div>
  );
}

export const AdminSlotsPage = () => {
  const toast = useToast();
  const [zones, setZones] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const search = useDebouncedValue(filters.search.trim(), 300);
  const [page, setPage] = useState(1);
  const [slots, setSlots] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selected, setSelected] = useState([]);
  const [dialog, setDialog] = useState(null); // 'single' | 'bulk' | 'edit'
  const [form, setForm] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.getZones().then((res) => setZones(res.zones || [])).catch(() => {});
  }, []);

  const load = useCallback(
    async ({ quiet } = {}) => {
      if (!quiet) setIsLoading(true);
      try {
        setError(null);
        const res = await api.getSlots({
          q: search,
          zoneId: filters.zoneId,
          status: filters.status,
          vehicleType: filters.vehicleType,
          page,
          limit: PAGE_SIZE,
        });
        setSlots(res.data);
        setPagination(res.pagination);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    },
    [search, filters.zoneId, filters.status, filters.vehicleType, page]
  );

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setPage(1);
    setSelected([]);
  }, [search, filters.zoneId, filters.status, filters.vehicleType]);
  useLiveRefresh(['slot:updated', 'reservation:changed'], () => load({ quiet: true }));

  const defaultZone = String(filters.zoneId !== 'all' ? filters.zoneId : zones[0]?.id || '');

  const openCreate = (mode) => {
    setFormErrors({});
    setForm(mode === 'bulk' ? blankBulk(defaultZone) : blankSingle(defaultZone));
    setDialog(mode);
  };

  const openEdit = (slot) => {
    setFormErrors({});
    setEditing(slot);
    setForm({
      slotNumber: slot.slotNumber,
      vehicleType: slot.vehicleType,
      layoutRow: String(slot.layoutRow ?? ''),
      layoutCol: String(slot.layoutCol ?? ''),
    });
    setDialog('edit');
  };

  const close = () => {
    setDialog(null);
    setEditing(null);
  };

  const num = (v) => (String(v).trim() === '' ? undefined : parseInt(v, 10));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (dialog === 'bulk') {
      if (!form.prefix.trim()) errs.prefix = 'Enter a prefix such as A1.';
      if (num(form.startNumber) > num(form.endNumber)) errs.range = 'The first number must not be larger than the last.';
      if (num(form.endNumber) - num(form.startNumber) > 199) errs.range = 'Create at most 200 slots at once.';
    } else if (!form.slotNumber.trim()) {
      errs.slotNumber = 'Enter a slot code.';
    }
    setFormErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      let res;
      if (dialog === 'bulk') {
        res = await api.bulkCreateSlots({
          zoneId: Number(form.zoneId),
          prefix: form.prefix.trim(),
          startNumber: num(form.startNumber),
          endNumber: num(form.endNumber),
          vehicleType: form.vehicleType,
        });
      } else if (dialog === 'single') {
        res = await api.createSlot({
          zoneId: Number(form.zoneId),
          slotNumber: form.slotNumber.trim(),
          vehicleType: form.vehicleType,
          layoutRow: num(form.layoutRow),
          layoutCol: num(form.layoutCol),
        });
      } else {
        res = await api.updateSlot(editing.id, {
          slotNumber: form.slotNumber.trim(),
          vehicleType: form.vehicleType,
          layoutRow: num(form.layoutRow),
          layoutCol: num(form.layoutCol),
        });
      }
      toast.success(res.message);
      close();
      await load({ quiet: true });
    } catch (err) {
      if (err.status === 409) setFormErrors({ slotNumber: err.message });
      else toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const runToggle = async () => {
    setBusy(true);
    try {
      const next = toggleTarget.status === 'maintenance' ? 'available' : 'maintenance';
      const res = await api.updateSlot(toggleTarget.id, { status: next });
      toast.success(res.message);
      setToggleTarget(null);
      await load({ quiet: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const runDelete = async () => {
    setBusy(true);
    try {
      const res = await api.deleteSlot(toDelete.id);
      toast.success(res.message);
      setToDelete(null);
      await load({ quiet: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const runBulk = async (status) => {
    setBusy(true);
    try {
      const res = await api.bulkSlotStatus(selected, status);
      if (res.skipped?.length) toast.warning(res.message);
      else toast.success(res.message);
      setSelected([]);
      await load({ quiet: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const hasFilters = JSON.stringify(filters) !== JSON.stringify(INITIAL_FILTERS);

  return (
    <div className="res-page">
      <PageHeader
        title="Slots"
        description="Every parking bay on campus. Rename, re-type or close bays; booked bays are protected until the booking ends."
        actions={
          <>
            <Button variant="outline" icon="grid" onClick={() => openCreate('bulk')} disabled={!zones.length}>
              Add a row of slots
            </Button>
            <Button icon="plus" onClick={() => openCreate('single')} disabled={!zones.length}>
              Add slot
            </Button>
          </>
        }
      />

      <SlotFilters filters={filters} onChange={setFilters} zones={zones} />

      {selected.length > 0 && (
        <div className="res-bulk-bar" role="region" aria-label="Bulk actions">
          <span>{selected.length} selected</span>
          <Button size="sm" variant="outline" onClick={() => runBulk('maintenance')} disabled={busy}>
            Close for maintenance
          </Button>
          <Button size="sm" variant="outline" onClick={() => runBulk('available')} disabled={busy}>
            Reopen
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected([])} style={{ color: 'inherit', marginLeft: 'auto' }}>
            Clear selection
          </Button>
        </div>
      )}

      {error ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : (
        <>
          <SlotsTable
            rows={slots}
            isLoading={isLoading}
            showZone={filters.zoneId === 'all'}
            onToggleMaintenance={setToggleTarget}
            onEdit={openEdit}
            onDelete={setToDelete}
            selectable
            selectedKeys={selected}
            onSelectionChange={setSelected}
            empty={
              <EmptyState
                icon="car"
                title={hasFilters ? 'No slots match these filters' : 'No slots yet'}
                description={hasFilters ? 'Try a different zone, status or code.' : 'Add a single slot or a whole row to get started.'}
                actionLabel={hasFilters ? 'Clear filters' : 'Add a row of slots'}
                onAction={hasFilters ? () => setFilters(INITIAL_FILTERS) : () => openCreate('bulk')}
              />
            }
          />
          <Pagination currentPage={page} totalPages={pagination.totalPages} total={pagination.total} pageSize={PAGE_SIZE} noun="slot" onPageChange={setPage} />
        </>
      )}

      <Modal
        isOpen={Boolean(dialog)}
        onClose={close}
        title={dialog === 'bulk' ? 'Add a row of slots' : dialog === 'edit' ? `Edit slot ${editing?.slotNumber}` : 'Add a slot'}
        subtitle={dialog === 'edit' ? 'Renaming keeps the slot’s booking history.' : undefined}
        footer={
          <>
            <Button variant="outline" onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" form="slot-form" isLoading={busy}>
              {dialog === 'bulk' ? 'Create slots' : dialog === 'edit' ? 'Save changes' : 'Add slot'}
            </Button>
          </>
        }
      >
        {form && (
          <form id="slot-form" onSubmit={submit} noValidate>
            <SlotForm form={form} setForm={setForm} zones={zones} errors={formErrors} mode={dialog} />
          </form>
        )}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={runToggle}
        isLoading={busy}
        title={toggleTarget?.status === 'maintenance' ? `Reopen slot ${toggleTarget?.slotNumber}?` : `Close slot ${toggleTarget?.slotNumber}?`}
        message={toggleTarget?.status === 'maintenance' ? 'Drivers can book it again straight away.' : 'Drivers won’t be able to book it until you reopen it.'}
        confirmLabel={toggleTarget?.status === 'maintenance' ? 'Reopen slot' : 'Close for maintenance'}
      />

      <ConfirmModal
        isOpen={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={runDelete}
        isLoading={busy}
        variant="danger"
        title={`Delete slot ${toDelete?.slotNumber}?`}
        message="It disappears from booking and slot lists. Past bookings that used it are kept for reports. Slots with active bookings can’t be deleted; to take a bay out of use for a while, close it for maintenance instead."
        confirmLabel="Delete slot"
      />
    </div>
  );
};
