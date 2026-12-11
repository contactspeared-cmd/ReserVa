import React, { useMemo, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { ErrorState, EmptyState } from '../../components/common/EmptyState';
import { SkeletonRows } from '../../components/common/Skeleton';
import { Tabs } from '../../components/common/Tabs';
import { CarParkMap } from '../../components/common/CarParkMap';
import { OccupancyMeter } from '../../components/console/OccupancyMeter';
import { formatTimeLabel, parseOperatingHours } from '../../utils/operatingHours';

const ALLOWED = { mixed: 'Cars and motorcycles', car: 'Cars only', motorcycle: 'Motorcycles only' };

export function zoneAvailabilityStatus(z) {
  if (z.status === 'closed') return 'closed';
  if (z.availableSlots === 0) return 'full';
  if (z.totalSlots && z.availableSlots / z.totalSlots <= 0.15) return 'few_left';
  return 'available';
}

export const ParkingZonesPage = () => {
  const [zones, setZones] = useState(null);
  const [slots, setSlots] = useState([]);
  const [error, setError] = useState(null);
  const [view, setView] = useState('map');

  const [search, setSearch] = useState('');
  const [availability, setAvailability] = useState('all');
  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');

  const load = useCallback(async () => {
    try {
      setError(null);
      const [zonesRes, slotsRes] = await Promise.all([
        api.getZones(),
        api.getSlots({ limit: 500 }).catch(() => ({ data: [] })),
      ]);
      setZones(zonesRes.zones || []);
      setSlots(slotsRes.data || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useLiveRefresh(['slot:updated', 'reservation:changed'], load, { delay: 800 });

  const query = search.trim().toLowerCase();
  const hasActiveFilters =
    query !== '' || availability !== 'all' || vehicleFilter !== 'all' || sortBy !== 'name';

  // Memoised: a new array makes the map redraw every bay, which can swallow a click.
  const filteredZones = useMemo(() => (zones || [])
    .filter((z) => {
      if (query && !`${z.name} ${z.location}`.toLowerCase().includes(query)) return false;
      if (availability !== 'all' && zoneAvailabilityStatus(z) !== availability) return false;
      if (vehicleFilter !== 'all' && z.allowedVehicleType !== 'mixed' && z.allowedVehicleType !== vehicleFilter) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'available-desc') return (b.availableSlots ?? 0) - (a.availableSlots ?? 0);
      if (sortBy === 'capacity-desc') return (b.totalSlots ?? 0) - (a.totalSlots ?? 0);
      return a.name.localeCompare(b.name);
    }), [zones, query, availability, vehicleFilter, sortBy]);

  const clearFilters = () => {
    setSearch('');
    setAvailability('all');
    setVehicleFilter('all');
    setSortBy('name');
  };

  return (
    <div className="res-page">
      <PageHeader
        title="Find Parking"
        description="Live availability across campus. Free counts update as drivers arrive and leave."
        actions={<Link to="/reserve" className="res-btn res-btn--primary">Reserve a slot</Link>}
      />

      {error && !zones ? (
        <ErrorState message={error} onRetry={load} />
      ) : !zones ? (
        <SkeletonRows rows={2} height={180} />
      ) : zones.length === 0 ? (
        <EmptyState bordered icon="map" title="No parking zones yet" description="The campus parking office hasn’t opened any zones for booking." />
      ) : (
        <>
          <Tabs
            variant="segmented"
            tabs={[
              { id: 'map', label: 'Map', icon: 'map' },
              { id: 'list', label: 'List', icon: 'list' },
            ]}
            activeTab={view}
            onChange={setView}
            label="View"
          />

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
              label="Availability"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              options={[
                { value: 'all', label: 'Any availability' },
                { value: 'available', label: 'Available' },
                { value: 'few_left', label: 'Few left' },
                { value: 'full', label: 'Full' },
                { value: 'closed', label: 'Closed' },
              ]}
            />
            <Select
              groupClassName="res-form-group--flush"
              label="Vehicle"
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              options={[
                { value: 'all', label: 'Any vehicle' },
                { value: 'car', label: 'Cars' },
                { value: 'motorcycle', label: 'Motorcycles' },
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
                { value: 'capacity-desc', label: 'Largest' },
              ]}
            />
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" icon="close" onClick={clearFilters}>
                Clear
              </Button>
            )}
          </div>

          <p className="res-text-sm res-text-muted" role="status">
            Showing {filteredZones.length} of {zones.length} zones
          </p>

          {filteredZones.length === 0 ? (
            <EmptyState
              bordered
              icon="search"
              title="No zones match your filters"
              description="Try another search term, availability or vehicle type."
              actionLabel="Clear filters"
              onAction={clearFilters}
            />
          ) : view === 'map' ? (
            <Card flush>
              <CarParkMap slots={slots} zones={filteredZones} />
            </Card>
          ) : (
            <div className="res-grid-2">
              {filteredZones.map((z) => {
                const hours = parseOperatingHours(z.operatingHours);
                const state = zoneAvailabilityStatus(z);
                return (
                  <Card key={z.id} title={z.name} subtitle={z.location} headerAction={<Badge status={state} size="sm" />}>
                    <div className="res-stack">
                      <p>
                        <span className="res-option__figure res-nums" style={{ fontSize: 'var(--font-size-2xl)' }}>{z.availableSlots}</span>{' '}
                        <span className="res-text-muted">of {z.totalSlots} slots free now</span>
                      </p>
                      <OccupancyMeter
                        compact
                        stats={{ total: z.totalSlots, available: z.availableSlots, reserved: z.reservedSlots, occupied: z.occupiedSlots, maintenance: z.maintenanceSlots }}
                      />
                      <dl className="res-dl">
                        <div className="res-dl__row"><dt>Open</dt><dd>{formatTimeLabel(hours.open)} – {formatTimeLabel(hours.close)}</dd></div>
                        <div className="res-dl__row"><dt>Vehicles</dt><dd>{ALLOWED[z.allowedVehicleType] || 'All'}</dd></div>
                      </dl>
                      <div className="res-cluster">
                        {z.status === 'closed' ? (
                          <span className="res-text-sm res-text-muted">Closed to new bookings</span>
                        ) : (
                          <Link to={`/reserve?zoneId=${z.id}`} className="res-btn res-btn--primary res-btn--sm">Reserve here</Link>
                        )}
                        <Link to={`/zones/${z.id}`} className="res-btn res-btn--outline res-btn--sm">See slots</Link>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
