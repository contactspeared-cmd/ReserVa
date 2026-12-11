import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Modal } from '../../components/common/Modal';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { bayQr } from '../../utils/qr';
import { QRCodeSvg } from '../../components/common/QRCodeSvg';
import { ErrorState, EmptyState } from '../../components/common/EmptyState';
import { SkeletonRows } from '../../components/common/Skeleton';
import { OccupancyMeter } from '../../components/console/OccupancyMeter';
import { OperatingHoursField, hoursAreValid } from '../../components/console/OperatingHoursField';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';

const ALLOWED = { mixed: 'Cars and motorcycles', car: 'Cars only', motorcycle: 'Motorcycles only' };

const blankZone = () => ({
  name: '',
  location: '',
  capacity: '50',
  allowedVehicleType: 'mixed',
  operatingHours: '06:00 - 18:00',
  status: 'open',
  latitude: '6.9125',
  longitude: '122.0595',
  gridRows: '10',
  gridCols: '18',
});

const toForm = (z) => ({
  name: z.name,
  location: z.location,
  capacity: String(z.capacity),
  allowedVehicleType: z.allowedVehicleType,
  operatingHours: z.operatingHours,
  status: z.status,
  latitude: String(z.latitude ?? ''),
  longitude: String(z.longitude ?? ''),
  gridRows: String(z.gridRows ?? ''),
  gridCols: String(z.gridCols ?? ''),
});

function validate(form) {
  const errs = {};
  if (form.name.trim().length < 2) errs.name = 'Give the zone a name.';
  if (form.location.trim().length < 2) errs.location = 'Describe where it is.';
  if (!(Number(form.capacity) > 0)) errs.capacity = 'Capacity must be at least 1.';
  if (!hoursAreValid(form.operatingHours)) errs.operatingHours = 'Closing time must be after opening time.';
  const lat = Number(form.latitude);
  const lng = Number(form.longitude);
  if (form.latitude !== '' && (Number.isNaN(lat) || lat < -90 || lat > 90)) errs.latitude = 'Latitude is between -90 and 90.';
  if (form.longitude !== '' && (Number.isNaN(lng) || lng < -180 || lng > 180)) errs.longitude = 'Longitude is between -180 and 180.';
  return errs;
}

function toPayload(form) {
  const n = (v) => (v === '' ? undefined : Number(v));
  return {
    name: form.name.trim(),
    location: form.location.trim(),
    capacity: n(form.capacity),
    allowedVehicleType: form.allowedVehicleType,
    operatingHours: form.operatingHours,
    status: form.status,
    latitude: n(form.latitude),
    longitude: n(form.longitude),
    gridRows: n(form.gridRows),
    gridCols: n(form.gridCols),
  };
}

export const AdminZonesPage = () => {
  const toast = useToast();
  const [zones, setZones] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null); // zone | 'new'
  const [form, setForm] = useState(blankZone());
  const [errors, setErrors] = useState({});
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');

  const [stickerZone, setStickerZone] = useState(null);
  const [stickers, setStickers] = useState(null);
  const [stickersError, setStickersError] = useState(null);
  const [stickersBusy, setStickersBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await api.getZones();
      setZones(res.zones);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useLiveRefresh(['slot:updated'], load, { delay: 800 });

  const normalizedQuery = search.trim().toLowerCase();
  const hasActiveFilters = normalizedQuery !== '' || statusFilter !== 'all' || sortBy !== 'name';
  const filteredZones = (zones || [])
    .filter((z) => {
      if (normalizedQuery && !`${z.name} ${z.location}`.toLowerCase().includes(normalizedQuery)) return false;
      if (statusFilter !== 'all' && z.status !== statusFilter) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'available-desc') return (b.availableSlots || 0) - (a.availableSlots || 0);
      if (sortBy === 'slots-desc') return (b.totalSlots || 0) - (a.totalSlots || 0);
      return a.name.localeCompare(b.name);
    });
  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setSortBy('name');
  };

  const open = (zone) => {
    setErrors({});
    setEditing(zone);
    setForm(zone === 'new' ? blankZone() : toForm(zone));
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const res = editing === 'new' ? await api.createZone(toPayload(form)) : await api.updateZone(editing.id, toPayload(form));
      toast.success(res.message);
      setEditing(null);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      const res = await api.deleteZone(toDelete.id);
      toast.success(res.message);
      setToDelete(null);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openStickers = async (zone) => {
    setStickerZone(zone);
    setStickers(null);
    setStickersError(null);
    try {
      const res = await api.getZoneBayTokens(zone.id);
      setStickers(res.bays);
    } catch (err) {
      setStickersError(err.message);
    }
  };

  const resyncBays = async () => {
    if (!stickerZone) return;
    setStickersBusy(true);
    try {
      const res = await api.resyncZoneBays(stickerZone.id);
      toast.success(res.message);
      await openStickers(stickerZone);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setStickersBusy(false);
    }
  };

  return (
    <div className="res-page">
      <PageHeader
        title="Zones"
        description="Parking areas on campus, their hours and who can park there."
        actions={<Button icon="plus" onClick={() => open('new')}>Add zone</Button>}
      />

      {zones && zones.length > 0 && (
        <div className="res-filter-bar">
          <Input
            groupClassName="res-filter-bar__search res-form-group--flush"
            label="Search"
            type="search"
            leftIcon="search"
            placeholder="Zone name or location"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            groupClassName="res-form-group--flush"
            label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Any status' },
              { value: 'open', label: 'Open' },
              { value: 'closed', label: 'Closed' },
            ]}
          />
          <Select
            groupClassName="res-form-group--flush"
            label="Sort by"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            options={[
              { value: 'name', label: 'Name (A–Z)' },
              { value: 'available-desc', label: 'Most free' },
              { value: 'slots-desc', label: 'Most slots' },
            ]}
          />
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" icon="close" onClick={clearFilters}>
              Clear
            </Button>
          )}
        </div>
      )}

      {error && !zones ? (
        <ErrorState message={error} onRetry={load} />
      ) : !zones ? (
        <SkeletonRows rows={2} height={180} />
      ) : zones.length === 0 ? (
        <EmptyState bordered icon="map" title="No zones yet" description="Add your first parking area, then create its slots." actionLabel="Add zone" onAction={() => open('new')} />
      ) : filteredZones.length === 0 ? (
        <EmptyState
          bordered
          icon="search"
          title="No zones match your filters"
          description="Try another search term or status."
          actionLabel="Clear filters"
          onAction={clearFilters}
        />
      ) : (
        <div className="res-grid-2">
          {filteredZones.map((z) => {
            const mismatch = z.totalSlots !== z.capacity;
            return (
              <Card key={z.id} title={z.name} subtitle={z.location} headerAction={<Badge status={z.status} size="sm" />}>
                <div className="res-stack">
                  <OccupancyMeter
                    stats={{ total: z.totalSlots, available: z.availableSlots, reserved: z.reservedSlots, occupied: z.occupiedSlots, maintenance: z.maintenanceSlots }}
                  />
                  <dl className="res-dl">
                    <div className="res-dl__row"><dt>Hours</dt><dd>{z.operatingHours}</dd></div>
                    <div className="res-dl__row"><dt>Vehicles</dt><dd>{ALLOWED[z.allowedVehicleType]}</dd></div>
                    <div className="res-dl__row">
                      <dt>Slots</dt>
                      <dd className="res-nums">
                        {z.totalSlots} created{mismatch ? ` · capacity set to ${z.capacity}` : ''}
                      </dd>
                    </div>
                  </dl>
                  <div className="res-cluster">
                    <Button size="sm" variant="outline" icon="edit" onClick={() => open(z)}>Edit</Button>
                    <Button size="sm" variant="outline" icon="qr" onClick={() => openStickers(z)}>Bay stickers</Button>
                    <Link to="/admin/slots" className="res-btn res-btn--ghost res-btn--sm">View slots</Link>
                    <Button size="sm" variant="ghost" icon="trash" onClick={() => setToDelete(z)} style={{ marginLeft: 'auto' }} aria-label={`Delete ${z.name}`} />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        maxWidth="lg"
        title={editing === 'new' ? 'Add a zone' : `Edit ${editing?.name || ''}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={busy}>Cancel</Button>
            <Button type="submit" form="zone-form" isLoading={busy}>{editing === 'new' ? 'Add zone' : 'Save changes'}</Button>
          </>
        }
      >
        <form id="zone-form" onSubmit={save} noValidate className="res-stack res-stack--sm">
          <div className="res-grid-2" style={{ gap: 'var(--space-3)' }}>
            <Input label="Name" value={form.name} onChange={set('name')} error={errors.name} required />
            <Input label="Location" value={form.location} onChange={set('location')} error={errors.location} placeholder="Beside the main gate" required />
          </div>
          <div className="res-grid-2" style={{ gap: 'var(--space-3)' }}>
            <Select label="Who can park" value={form.allowedVehicleType} onChange={set('allowedVehicleType')} options={Object.entries(ALLOWED).map(([value, label]) => ({ value, label }))} />
            <Select
              label="Status"
              value={form.status}
              onChange={set('status')}
              options={[
                { value: 'open', label: 'Open for bookings' },
                { value: 'closed', label: 'Closed: no new bookings' },
              ]}
            />
          </div>
          <OperatingHoursField value={form.operatingHours} onChange={(v) => setForm({ ...form, operatingHours: v })} error={errors.operatingHours} />
          <Input label="Planned capacity" type="number" min="1" value={form.capacity} onChange={set('capacity')} error={errors.capacity} helperText="For reference. Bookable bays are the slots you create." />
          <details>
            <summary className="res-label" style={{ cursor: 'pointer', marginBottom: 'var(--space-3)' }}>Map position and layout</summary>
            <div className="res-grid-2" style={{ gap: 'var(--space-3)' }}>
              <Input label="Latitude" inputMode="decimal" value={form.latitude} onChange={set('latitude')} error={errors.latitude} />
              <Input label="Longitude" inputMode="decimal" value={form.longitude} onChange={set('longitude')} error={errors.longitude} />
              <Input label="Grid rows" type="number" min="1" value={form.gridRows} onChange={set('gridRows')} />
              <Input label="Grid columns" type="number" min="1" value={form.gridCols} onChange={set('gridCols')} />
            </div>
          </details>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
        isLoading={busy}
        variant="danger"
        title={`Delete ${toDelete?.name}?`}
        message={`The zone and its ${toDelete?.totalSlots ?? 0} slots disappear from booking, staff and admin lists. Past bookings are kept for reports. Zones with active bookings can’t be deleted; to pause bookings for now, set the zone to Closed instead.`}
        confirmLabel="Delete zone"
      />

      <Modal
        isOpen={Boolean(stickerZone)}
        onClose={() => setStickerZone(null)}
        maxWidth="lg"
        title={`Bay stickers · ${stickerZone?.name || ''}`}
        subtitle="Print and post one QR sticker on each bay. Staff scan them to check drivers in and out."
        footer={
          <>
            <Button variant="outline" onClick={resyncBays} isLoading={stickersBusy} disabled={stickersBusy}>
              Re-position bays
            </Button>
            <Button variant="outline" onClick={() => setStickerZone(null)}>Close</Button>
            <Button icon="file" onClick={() => window.print()} disabled={!stickers?.length}>
              Print stickers
            </Button>
          </>
        }
      >
        {stickersError ? (
          <Callout tone="danger">{stickersError}</Callout>
        ) : !stickers ? (
          <SkeletonRows rows={2} height={80} />
        ) : stickers.length === 0 ? (
          <EmptyState icon="qr" title="No bays yet" description="Create slots in this zone first, then print their stickers." />
        ) : (
          <div className="res-sticker-sheet">
            {stickers.map((bay) => (
              <div key={bay.slotId} className="res-sticker">
                <QRCodeSvg value={bayQr(bay.token)} size={112} label={`Bay ${bay.slotNumber} sticker`} />
                <strong className="res-sticker__num">{bay.slotNumber}</strong>
                <span className="res-sticker__zone">{stickerZone?.name}</span>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};
