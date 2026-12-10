import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Chip } from '../../components/common/Chip';
import { ErrorState, EmptyState } from '../../components/common/EmptyState';
import { SkeletonRows } from '../../components/common/Skeleton';
import { SlotGridCell } from '../../components/common/SlotGridCell';
import { OccupancyMeter } from '../../components/console/OccupancyMeter';
import { getGoogleMapsDirectionsUrl } from '../../components/common/CarParkMap';
import { zoneAvailabilityStatus } from './ParkingZonesPage';

const TYPES = [
  { id: 'all', label: 'All' },
  { id: 'car', label: 'Car' },
  { id: 'pwd', label: 'PWD' },
  { id: 'motorcycle', label: 'Motorcycle' },
];

export const ZoneDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [zone, setZone] = useState(null);
  const [error, setError] = useState(null);
  const [type, setType] = useState('all');

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await api.getZoneById(id);
      setZone(res.zone);
    } catch (err) {
      setError(err);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);
  useLiveRefresh(['slot:updated'], load, { delay: 600 });

  const rows = useMemo(() => {
    if (!zone) return [];
    const byRow = new Map();
    zone.slots
      .filter((s) => type === 'all' || s.vehicleType === type)
      .forEach((s) => {
        const key = s.layoutRow || 0;
        if (!byRow.has(key)) byRow.set(key, []);
        byRow.get(key).push(s);
      });
    return [...byRow.entries()].sort((a, b) => a[0] - b[0]).map(([row, slots]) => ({ row, slots: slots.sort((a, b) => (a.layoutCol || 0) - (b.layoutCol || 0)) }));
  }, [zone, type]);

  if (error && !zone) {
    return (
      <div className="res-page">
        <PageHeader title="Zone" backTo="/zones" backLabel="Find parking" />
        <ErrorState title={error.status === 404 ? 'Zone not found' : undefined} message={error.message} onRetry={error.status === 404 ? undefined : load} />
      </div>
    );
  }

  if (!zone) {
    return (
      <div className="res-page">
        <SkeletonRows rows={3} height={120} />
      </div>
    );
  }

  const counts = {
    total: zone.totalSlots,
    available: zone.availableSlots,
    reserved: zone.reservedSlots,
    occupied: zone.occupiedSlots,
    maintenance: zone.slots.filter((s) => s.status === 'maintenance').length,
  };

  return (
    <div className="res-page">
      <PageHeader
        title={zone.name}
        description={`${zone.location} · open ${zone.operatingHours}`}
        backTo="/zones"
        backLabel="Find parking"
        actions={
          <>
            <a className="res-btn res-btn--outline" href={getGoogleMapsDirectionsUrl(zone)} target="_blank" rel="noopener noreferrer">
              Directions
            </a>
            {zone.status !== 'closed' && (
              <Link to={`/reserve?zoneId=${zone.id}`} className="res-btn res-btn--primary">
                Reserve here
              </Link>
            )}
          </>
        }
      />

      <Card>
        <div className="res-stack res-stack--sm">
          <div className="res-cluster res-cluster--between">
            <p>
              <span className="res-option__figure res-nums">{zone.availableSlots}</span> <span className="res-text-muted">of {zone.totalSlots} free right now</span>
            </p>
            <Badge status={zoneAvailabilityStatus(zone)} />
          </div>
          <OccupancyMeter stats={counts} />
        </div>
      </Card>

      <section className="res-stack" aria-labelledby="layout-heading">
        <div className="res-cluster res-cluster--between">
          <h2 id="layout-heading" className="res-section-title">Slot layout</h2>
          <div className="res-cluster" role="group" aria-label="Show slot type">
            {TYPES.map((t) => (
              <Chip key={t.id} label={t.label} active={type === t.id} onClick={() => setType(t.id)} />
            ))}
          </div>
        </div>
        <p className="res-helper-text">Tap a slot to reserve it. Colors show right now; a slot that’s taken can still be booked for another time.</p>
        {rows.length === 0 ? (
          <EmptyState icon="car" title="No slots of this type here" />
        ) : (
          rows.map(({ row, slots }) => (
            <div key={row} className="res-stack res-stack--sm">
              <span className="res-text-xs res-text-muted">Row {row}</span>
              <div className="res-slot-grid">
                {slots.map((s) => (
                  <SlotGridCell
                    key={s.id}
                    slotNumber={s.slotNumber}
                    status={s.status}
                    vehicleType={s.vehicleType}
                    allowBooked
                    disabled={zone.status === 'closed'}
                    onClick={() => navigate(`/reserve?zoneId=${zone.id}&slotId=${s.id}`)}
                  />
                ))}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
};
