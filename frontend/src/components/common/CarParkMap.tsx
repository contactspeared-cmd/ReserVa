import React, { useState } from 'react';
import { Slot, Zone } from '../../services/api';
import { Icon } from './Icon';

interface CarParkMapProps {
  slots: Slot[];
  zones: Zone[];
  selectedSlot: Slot | null;
  onSelectSlot: (slot: Slot) => void;
  filterVehicleType?: string;
  filterStatus?: string;
  searchQuery?: string;
}

export const CarParkMap: React.FC<CarParkMapProps> = ({
  slots,
  zones,
  selectedSlot,
  onSelectSlot,
  filterVehicleType = 'all',
  filterStatus = 'all',
  searchQuery = '',
}) => {
  const [activeCampusZoneId, setActiveCampusZoneId] = useState<number | 'all'>('all');

  const activeZone = zones.find((z) => z.id === activeCampusZoneId);

  const displayedSlots = slots.filter((slot) => {
    if (activeCampusZoneId !== 'all' && slot.zoneId !== activeCampusZoneId) {
      return false;
    }
    return true;
  });

  const isSlotMatchingFilter = (slot: Slot): boolean => {
    if (searchQuery.trim() && !slot.slotNumber.toLowerCase().includes(searchQuery.toLowerCase().trim())) {
      return false;
    }
    if (filterVehicleType !== 'all' && slot.vehicleType !== filterVehicleType) {
      return false;
    }
    if (filterStatus !== 'all' && slot.status !== filterStatus) {
      return false;
    }
    return true;
  };

  const availableCount = displayedSlots.filter((s) => s.status === 'available').length;
  const reservedCount = displayedSlots.filter((s) => s.status === 'reserved').length;
  const occupiedCount = displayedSlots.filter((s) => s.status === 'occupied').length;
  const maintenanceCount = displayedSlots.filter((s) => s.status === 'maintenance').length;
  const totalCount = displayedSlots.length;
  const occupancyPct = totalCount > 0 ? Math.round(((totalCount - availableCount) / totalCount) * 100) : 0;

  const groupedByPrefix: { [key: string]: Slot[] } = {};
  displayedSlots.forEach((slot) => {
    const prefix = slot.slotNumber.split('-')[0] || 'Standard';
    if (!groupedByPrefix[prefix]) {
      groupedByPrefix[prefix] = [];
    }
    groupedByPrefix[prefix].push(slot);
  });

  const getSectionTitle = (prefix: string): { title: string; subtitle: string; icon: 'car' | 'pwd' | 'motorcycle' } => {
    switch (prefix) {
      case 'A1':
        return {
          title: 'Campus A · West Bay (A1)',
          subtitle: 'PWD Priority & Standard 4-Wheel Vehicles · Near College of Engineering Gate',
          icon: 'car',
        };
      case 'A2':
        return {
          title: 'Campus A · Central Bay (A2)',
          subtitle: 'Standard 4-Wheel Vehicles · Main Circulation Driveway',
          icon: 'car',
        };
      case 'A3':
        return {
          title: 'Campus A · South Shelter (A3)',
          subtitle: 'Designated 2-Wheel Motorcycles & Scooters · Covered Bay',
          icon: 'motorcycle',
        };
      case 'B1':
        return {
          title: 'Campus B · North Concourse (B1)',
          subtitle: 'PWD & Standard 4-Wheel Vehicles · Front Access Point',
          icon: 'car',
        };
      case 'B2':
        return {
          title: 'Campus B · East Bay (B2)',
          subtitle: 'Standard 4-Wheel Vehicles · San Jose Road Access',
          icon: 'car',
        };
      case 'B3':
        return {
          title: 'Campus B · Motorcycle Bay (B3)',
          subtitle: 'Designated 2-Wheel Vehicles',
          icon: 'motorcycle',
        };
      default:
        return {
          title: `Zone Section ${prefix}`,
          subtitle: 'Campus Parking Section',
          icon: 'car',
        };
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', background: '#fff', padding: '16px', borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Car Park Layout:
          </span>
          <button
            type="button"
            onClick={() => setActiveCampusZoneId('all')}
            style={{
              padding: '6px 14px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              border: '1px solid',
              borderColor: activeCampusZoneId === 'all' ? 'var(--color-primary)' : 'var(--color-border)',
              background: activeCampusZoneId === 'all' ? 'var(--color-primary)' : '#fff',
              color: activeCampusZoneId === 'all' ? '#fff' : 'var(--color-text)',
              transition: 'all 0.15s ease',
            }}
          >
            All Campus Grounds ({slots.length} Slots)
          </button>
          {zones.map((zone) => {
            const isSelected = activeCampusZoneId === zone.id;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => setActiveCampusZoneId(zone.id)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: '1px solid',
                  borderColor: isSelected ? 'var(--color-primary)' : 'var(--color-border)',
                  background: isSelected ? 'var(--color-primary)' : '#fff',
                  color: isSelected ? '#fff' : 'var(--color-text)',
                  transition: 'all 0.15s ease',
                }}
              >
                {zone.name} ({zone.availableSlots ?? 0} free)
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '12px' }}>
          <span style={{ color: 'var(--color-text-muted)' }}>
            <strong>{availableCount}</strong> of {totalCount} bays available ({occupancyPct}% full)
          </span>
        </div>
      </div>

      <div
        style={{
          borderRadius: '16px',
          border: '2px solid #3F3F46',
          background: '#18181B',
          padding: '24px',
          boxShadow: 'var(--shadow-lg)',
          overflowX: 'auto',
          position: 'relative',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', borderBottom: '1px dashed #52525B', paddingBottom: '16px', marginBottom: '20px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', background: '#10B981', boxShadow: '0 0 8px #10B981' }} />
              <h2 style={{ fontSize: '16px', fontWeight: 800, color: '#F4F4F5', margin: 0, letterSpacing: '0.5px' }}>
                {activeZone ? activeZone.name.toUpperCase() : 'WMSU CAMPUS PARKING FACILITY'} — LIVE CAR PARK SCHEMATIC
              </h2>
            </div>
            <p style={{ fontSize: '11px', color: '#A1A1AA', margin: '4px 0 0' }}>
              {activeZone ? activeZone.location : 'Real-time spatial slot status · Click on any highlighted bay to reserve'}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '10px', fontWeight: 800, color: '#FDE047', background: '#854D0E', padding: '4px 10px', borderRadius: '4px', letterSpacing: '1px' }}>
              MAX 10 KM/H SPEED LIMIT
            </span>
            <span style={{ fontSize: '10px', fontWeight: 800, color: '#E4E4E7', background: '#27272A', padding: '4px 10px', borderRadius: '4px', border: '1px solid #3F3F46' }}>
              PEDESTRIAN PRIORITY
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#27272A', borderRadius: '8px', padding: '10px 16px', border: '1px solid #3F3F46', marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '8px', height: '24px', background: '#10B981', borderRadius: '2px' }} />
            <div>
              <span style={{ fontSize: '10px', fontWeight: 800, color: '#10B981', letterSpacing: '1px', textTransform: 'uppercase' }}>
                GATE 1 • MAIN ENTRY
              </span>
              <span style={{ display: 'block', fontSize: '10px', color: '#A1A1AA' }}>
                Automatic Boom Barrier & RFID Scanner ➔
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ height: '4px', width: '32px', background: '#FDE047', borderRadius: '2px' }} />
            <span style={{ fontSize: '10px', fontWeight: 800, color: '#FDE047', letterSpacing: '1px' }}>
              TWO-WAY CIRCULATION LANE ⇄
            </span>
            <span style={{ height: '4px', width: '32px', background: '#FDE047', borderRadius: '2px' }} />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div>
              <span style={{ fontSize: '10px', fontWeight: 800, color: '#EF4444', letterSpacing: '1px', textTransform: 'uppercase' }}>
                GATE 2 • CAMPUS EXIT
              </span>
              <span style={{ display: 'block', fontSize: '10px', color: '#A1A1AA' }}>
                ➔ To Normal Road / San Jose Ave
              </span>
            </div>
            <div style={{ width: '8px', height: '24px', background: '#EF4444', borderRadius: '2px' }} />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
          {Object.keys(groupedByPrefix).map((prefix) => {
            const sectionSlots = groupedByPrefix[prefix];
            const meta = getSectionTitle(prefix);

            return (
              <div
                key={prefix}
                style={{
                  background: '#202024',
                  borderRadius: '12px',
                  padding: '18px',
                  border: '1px solid #3F3F46',
                  position: 'relative',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '14px', borderBottom: '1px solid #2E2E33', paddingBottom: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ display: 'flex', width: '28px', height: '28px', borderRadius: '6px', background: '#27272A', color: '#F4F4F5', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={meta.icon} size={16} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '13px', fontWeight: 800, color: '#FFFFFF', margin: 0, letterSpacing: '0.5px' }}>
                        {meta.title}
                      </h3>
                      <p style={{ fontSize: '10px', color: '#A1A1AA', margin: '2px 0 0' }}>
                        {meta.subtitle}
                      </p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px' }}>
                    <span style={{ color: '#10B981', fontWeight: 700 }}>
                      {sectionSlots.filter((s) => s.status === 'available').length} Available
                    </span>
                    <span style={{ color: '#71717A' }}>·</span>
                    <span style={{ color: '#A1A1AA' }}>
                      {sectionSlots.length} Total Bays
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(82px, 1fr))',
                    gap: '10px',
                    padding: '8px 4px',
                  }}
                >
                  {sectionSlots.map((slot) => {
                    const matchesFilter = isSlotMatchingFilter(slot);
                    const isSelected = selectedSlot?.id === slot.id;

                    let bg = '#166534';
                    let border = '#22C55E';
                    let text = '#FFFFFF';
                    let statusLabel = 'Available';
                    let statusIcon: 'check' | 'clock' | 'car' | 'warning' = 'check';

                    if (slot.status === 'reserved') {
                      bg = '#7F1D1D';
                      border = '#EF4444';
                      text = '#FEE2E2';
                      statusLabel = 'Reserved';
                      statusIcon = 'clock';
                    } else if (slot.status === 'occupied') {
                      bg = '#3F3F46';
                      border = '#71717A';
                      text = '#D4D4D8';
                      statusLabel = 'Occupied';
                      statusIcon = 'car';
                    } else if (slot.status === 'maintenance') {
                      bg = '#78350F';
                      border = '#F59E0B';
                      text = '#FEF3C7';
                      statusLabel = 'Maintenance';
                      statusIcon = 'warning';
                    }

                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => onSelectSlot(slot)}
                        title={`Slot ${slot.slotNumber} • ${slot.vehicleType.toUpperCase()} • ${statusLabel}`}
                        style={{
                          position: 'relative',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 4px',
                          minHeight: '68px',
                          borderRadius: '8px',
                          background: bg,
                          border: `2px solid ${isSelected ? '#FFFFFF' : border}`,
                          boxShadow: isSelected
                            ? '0 0 12px rgba(255, 255, 255, 0.8)'
                            : slot.status === 'available'
                            ? '0 2px 6px rgba(34, 197, 94, 0.2)'
                            : 'none',
                          color: text,
                          cursor: 'pointer',
                          opacity: matchesFilter ? 1 : 0.25,
                          transform: isSelected ? 'scale(1.04)' : 'none',
                          transition: 'all 0.15s ease',
                          userSelect: 'none',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', padding: '0 4px', fontSize: '9px', fontWeight: 800, opacity: 0.9 }}>
                          <span>{slot.vehicleType === 'pwd' ? '♿ PWD' : slot.vehicleType === 'motorcycle' ? 'MOTO' : 'CAR'}</span>
                          <Icon name={statusIcon} size={10} />
                        </div>

                        <div style={{ fontSize: '13px', fontWeight: 900, letterSpacing: '0.5px' }}>
                          {slot.slotNumber}
                        </div>

                        <div style={{ fontSize: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', opacity: 0.85 }}>
                          {statusLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px dashed #3F3F46', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', fontSize: '11px', color: '#A1A1AA' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 800, color: '#71717A', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Map Legend:
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#166534', border: '1px solid #22C55E' }} />
              <span style={{ color: '#F4F4F5' }}>Available ({availableCount})</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#7F1D1D', border: '1px solid #EF4444' }} />
              <span style={{ color: '#F4F4F5' }}>Reserved ({reservedCount})</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#3F3F46', border: '1px solid #71717A' }} />
              <span style={{ color: '#F4F4F5' }}>Occupied ({occupiedCount})</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#78350F', border: '1px solid #F59E0B' }} />
              <span style={{ color: '#F4F4F5' }}>Maintenance ({maintenanceCount})</span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ color: '#71717A' }}>Live Sync:</span>
            <span style={{ color: '#10B981', fontWeight: 700 }}>Active</span>
          </div>
        </div>
      </div>
    </div>
  );
};
