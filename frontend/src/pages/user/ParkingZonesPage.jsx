import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Icon } from '../../components/common/Icon';
import { ZoneMap } from '../../components/common/ZoneMap';

export const ParkingZonesPage = () => {
  const [zones, setZones] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const { socket } = useAuth();
  const navigate = useNavigate();

  const fetchZones = async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const res = await api.getZones();
      setZones(res.zones);
    } catch (err) {
      setLoadError(err.message || 'Failed to load campus zones. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchZones();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handleSlotUpdate = () => {
      fetchZones();
    };
    socket.on('slot:updated', handleSlotUpdate);
    socket.on('reservation:changed', handleSlotUpdate);

    return () => {
      socket.off('slot:updated', handleSlotUpdate);
      socket.off('reservation:changed', handleSlotUpdate);
    };
  }, [socket]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const hasActiveFilters = normalizedQuery !== '' || availabilityFilter !== 'all' || sortBy !== 'name';

  const filteredZones = zones
    .filter((zone) => {
      if (normalizedQuery) {
        const haystack = [zone.name, zone.location, zone.allowedVehicleType, zone.operatingHours]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }

      const available = zone.availableSlots ?? 0;
      if (availabilityFilter === 'available' && available === 0) return false;
      if (availabilityFilter === 'few' && !(available > 0 && available <= 15)) return false;
      if (availabilityFilter === 'full' && available !== 0) return false;

      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'available-desc') return (b.availableSlots ?? 0) - (a.availableSlots ?? 0);
      if (sortBy === 'capacity-desc') return (b.totalSlots || b.capacity || 0) - (a.totalSlots || a.capacity || 0);
      return a.name.localeCompare(b.name);
    });

  const clearFilters = () => {
    setSearchQuery('');
    setAvailabilityFilter('all');
    setSortBy('name');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>Campus Parking Zones</h1>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            Select a designated WMSU campus zone to inspect live availability or reserve a slot
          </p>
        </div>
        <Button
          variant="primary"
          icon="ticket"
          onClick={() => navigate('/reserve')}
        >
          Reserve a Slot
        </Button>
      </div>

      {loadError && (
        <div
          role="alert"
          style={{ borderRadius: '12px', border: '1px solid #FECDD3', background: 'var(--color-primary-tint)', padding: '12px 16px', fontSize: '12px', color: 'var(--color-primary-dark)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Icon name="warning" size={16} />
            <span>{loadError}</span>
          </span>
          <Button variant="outline" size="sm" onClick={fetchZones}>
            Retry
          </Button>
        </div>
      )}

      {!isLoading && zones.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: '1 1 240px', minWidth: '200px' }}>
            <div style={{ position: 'absolute', left: '12px', color: 'var(--color-text-muted)', display: 'flex', pointerEvents: 'none' }}>
              <Icon name="search" size={16} />
            </div>
            <input
              type="search"
              className="res-input-field"
              placeholder="Search zones by name, location, vehicle type, or hours..."
              aria-label="Search campus zones"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '36px' }}
            />
          </div>

          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: '0 1 200px', minWidth: '170px' }}>
            <select
              className="res-select-field"
              aria-label="Filter zones by availability"
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value)}
            >
              <option value="all">All Availability</option>
              <option value="available">Has Available Slots</option>
              <option value="few">Few Left (≤ 15)</option>
              <option value="full">Full</option>
            </select>
            <div style={{ position: 'absolute', right: '12px', pointerEvents: 'none', color: 'var(--color-text-muted)', display: 'flex' }}>
              <Icon name="chevronDown" size={16} />
            </div>
          </div>

          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: '0 1 190px', minWidth: '160px' }}>
            <select
              className="res-select-field"
              aria-label="Sort campus zones"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="name">Name (A–Z)</option>
              <option value="available-desc">Most Available</option>
              <option value="capacity-desc">Largest Capacity</option>
            </select>
            <div style={{ position: 'absolute', right: '12px', pointerEvents: 'none', color: 'var(--color-text-muted)', display: 'flex' }}>
              <Icon name="chevronDown" size={16} />
            </div>
          </div>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" icon="close" onClick={clearFilters}>
              Clear Filters
            </Button>
          )}

          <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginLeft: 'auto' }}>
            Showing {filteredZones.length} of {zones.length} zones
          </span>
        </div>
      )}

      {isLoading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
          {[1, 2].map((n) => (
            <div key={n} style={{ height: '256px', borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '24px', animation: 'res-pulse 1.5s ease-in-out infinite' }} />
          ))}
        </div>
      ) : loadError && zones.length === 0 ? null : filteredZones.length === 0 ? (
        <div style={{ borderRadius: 'var(--radius-card)', border: '1px dashed var(--color-border)', background: '#fff', padding: '48px', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px', color: 'var(--color-border)' }}>
            <Icon name={zones.length === 0 ? 'map' : 'search'} size={40} />
          </div>
          <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#27272A', margin: 0 }}>
            {zones.length === 0 ? 'No campus zones yet' : 'No zones match your filters'}
          </h3>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '4px', maxWidth: '380px', marginInline: 'auto' }}>
            {zones.length === 0
              ? 'Parking zones will appear here once they are configured by the administrator.'
              : 'Try a different search term, availability, or sort option.'}
          </p>
          {zones.length > 0 && (
            <Button variant="secondary" size="sm" style={{ marginTop: '16px' }} onClick={clearFilters}>
              Clear Filters
            </Button>
          )}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
          {filteredZones.map((zone) => {
            const available = zone.availableSlots ?? 0;
            const total = zone.totalSlots || zone.capacity;
            const occupancyPct = total > 0 ? Math.round(((total - available) / total) * 100) : 0;
            const isFewLeft = available > 0 && available <= 15;
            const isFull = available === 0;

            return (
              <Card
                key={zone.id}
                headerAction={
                  <Badge
                    status={isFull ? 'Occupied' : isFewLeft ? 'Maintenance' : 'Available'}
                  />
                }
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                    <div style={{ display: 'flex', height: '40px', width: '40px', alignItems: 'center', justifyContent: 'center', borderRadius: '12px', background: 'var(--color-primary-tint)', color: 'var(--color-primary)' }}>
                      <Icon name="map" size={20} />
                    </div>
                    <div>
                      <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>
                        {zone.name}
                      </h2>
                      <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '4px', margin: '2px 0 0' }}>
                        <Icon name="map" size={12} />
                        <span>{zone.location}</span>
                      </p>
                    </div>
                  </div>

                  <div style={{ marginTop: '20px', borderRadius: '12px', background: '#FAFAFA', padding: '16px', border: '1px solid #F4F4F5' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '8px' }}>
                      <div>
                        <span style={{ fontSize: '24px', fontWeight: 900, color: 'var(--color-text)' }}>{available}</span>
                        <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-muted)', marginLeft: '6px' }}>
                          / {total} slots available
                        </span>
                      </div>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#3F3F46' }}>{occupancyPct}% full</span>
                    </div>

                    <div style={{ height: '8px', width: '100%', borderRadius: '999px', background: '#E4E4E7', overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          borderRadius: '999px',
                          transition: 'width 0.5s',
                          width: `${occupancyPct}%`,
                          background: occupancyPct > 85 ? 'var(--color-primary)' : occupancyPct > 60 ? '#F59E0B' : '#059669',
                        }}
                      />
                    </div>

                    <div style={{ marginTop: '12px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', textAlign: 'center', fontSize: '11px', paddingTop: '8px', borderTop: '1px solid rgba(228,228,231,0.6)' }}>
                      <div>
                        <span style={{ display: 'block', color: '#A1A1AA' }}>Reserved</span>
                        <span style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{zone.reservedSlots ?? 0}</span>
                      </div>
                      <div>
                        <span style={{ display: 'block', color: '#A1A1AA' }}>Occupied</span>
                        <span style={{ fontWeight: 700, color: '#3F3F46' }}>{zone.occupiedSlots ?? 0}</span>
                      </div>
                      <div>
                        <span style={{ display: 'block', color: '#A1A1AA' }}>Maintenance</span>
                        <span style={{ fontWeight: 700, color: '#B45309' }}>{zone.maintenanceSlots ?? 0}</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px', color: '#3F3F46' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Icon name="clock" size={14} />
                        Operating Hours:
                      </span>
                      <span style={{ fontWeight: 600, color: '#3F3F46' }}>{zone.operatingHours}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Icon name="car" size={14} />
                        Allowed Vehicles:
                      </span>
                      <span style={{ fontWeight: 600, color: '#3F3F46', textTransform: 'capitalize' }}>
                        {zone.allowedVehicleType} (Cars, Motorcycles, PWD)
                      </span>
                    </div>
                  </div>

                  {zone.latitude && zone.longitude && (
                    <ZoneMap
                      latitude={zone.latitude}
                      longitude={zone.longitude}
                      zoneName={zone.name}
                      availableSlots={available}
                      totalSlots={total}
                      height={140}
                    />
                  )}
                </div>

                <div style={{ marginTop: '24px', display: 'flex', alignItems: 'center', gap: '12px', paddingTop: '16px', borderTop: '1px solid #F4F4F5' }}>
                  <Button
                    variant="outline"
                    icon="grid"
                    onClick={() => navigate(`/slots?zoneId=${zone.id}`)}
                    style={{ flex: 1 }}
                  >
                    View Slot Grid
                  </Button>
                  <Button
                    variant="primary"
                    icon="arrow"
                    iconPosition="right"
                    disabled={isFull}
                    onClick={() => navigate(`/reserve?zoneId=${zone.id}`)}
                    style={{ flex: 1 }}
                  >
                    {isFull ? 'Zone Full' : 'Reserve Slot'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
