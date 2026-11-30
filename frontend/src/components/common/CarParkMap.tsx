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
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [activeCampusZoneId, setActiveCampusZoneId] = useState<number | 'all'>('all');
  const [rotationAngle, setRotationAngle] = useState<number>(-22);
  const [tiltAngle, setTiltAngle] = useState<number>(54);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [hoveredSlot, setHoveredSlot] = useState<Slot | null>(null);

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

  const getSectionMeta = (prefix: string) => {
    switch (prefix) {
      case 'A1':
        return {
          title: 'Campus A · West Wing Bay (A1)',
          subtitle: 'PWD Accessible (♿ A1-01 to A1-10) & Standard 4-Wheel Vehicles · Near Main Gate',
          icon: 'car' as const,
          curbColor: '#3B82F6',
        };
      case 'A2':
        return {
          title: 'Campus A · Central Wing Bay (A2)',
          subtitle: 'Standard 4-Wheel Vehicles · Central Circulation Driveway',
          icon: 'car' as const,
          curbColor: '#F59E0B',
        };
      case 'A3':
        return {
          title: 'Campus A · South Motorcycle Shelter (A3)',
          subtitle: 'Designated 2-Wheel Motorcycles & Scooters · Covered Enclosure',
          icon: 'motorcycle' as const,
          curbColor: '#10B981',
        };
      case 'B1':
        return {
          title: 'Campus B · North Concourse (B1)',
          subtitle: 'PWD Accessible (♿ B1-01 to B1-06) & Standard Vehicles · San Jose Road Access',
          icon: 'car' as const,
          curbColor: '#3B82F6',
        };
      case 'B2':
        return {
          title: 'Campus B · East Bay (B2)',
          subtitle: 'Standard 4-Wheel Vehicles',
          icon: 'car' as const,
          curbColor: '#F59E0B',
        };
      case 'B3':
        return {
          title: 'Campus B · Motorcycle Bay (B3)',
          subtitle: 'Designated 2-Wheel Parking',
          icon: 'motorcycle' as const,
          curbColor: '#10B981',
        };
      default:
        return {
          title: `Parking Section ${prefix}`,
          subtitle: 'Campus Parking Section',
          icon: 'car' as const,
          curbColor: '#71717A',
        };
    }
  };

  const getCarColor = (id: number): { body: string; roof: string; glass: string } => {
    const palette = [
      { body: '#DC2626', roof: '#B91C1C', glass: '#93C5FD' },
      { body: '#2563EB', roof: '#1D4ED8', glass: '#BFDBFE' },
      { body: '#475569', roof: '#334155', glass: '#94A3B8' },
      { body: '#E2E8F0', roof: '#CBD5E1', glass: '#64748B' },
      { body: '#15803D', roof: '#166534', glass: '#BBF7D0' },
      { body: '#B45309', roof: '#92400E', glass: '#FDE68A' },
      { body: '#0F172A', roof: '#020617', glass: '#475569' },
    ];
    return palette[id % palette.length];
  };

  const renderParkedVehicle = (slot: Slot, is3D: boolean) => {
    const isMoto = slot.vehicleType === 'motorcycle';
    const carColor = getCarColor(slot.id);

    if (isMoto) {
      return (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            transform: is3D ? 'translateZ(10px)' : 'none',
            transition: 'transform 0.4s ease',
          }}
        >
          <div
            style={{
              width: '16px',
              height: '34px',
              borderRadius: '6px',
              background: carColor.body,
              border: '1.5px solid rgba(0,0,0,0.5)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '2px 0',
              boxShadow: is3D ? '0 6px 10px rgba(0,0,0,0.6)' : '0 2px 4px rgba(0,0,0,0.4)',
            }}
          >
            <div style={{ width: '8px', height: '6px', background: '#FEF08A', borderRadius: '2px' }} />
            <div style={{ width: '10px', height: '14px', background: carColor.roof, borderRadius: '3px' }} />
            <div style={{ width: '8px', height: '3px', background: '#EF4444', borderRadius: '1px' }} />
          </div>
        </div>
      );
    }

    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          transform: is3D ? 'translateZ(14px)' : 'none',
          transition: 'transform 0.4s ease',
        }}
      >
        <div
          style={{
            width: '34px',
            height: '52px',
            borderRadius: '7px',
            background: carColor.body,
            border: '1.5px solid rgba(0,0,0,0.4)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            position: 'relative',
            boxShadow: is3D ? '0 10px 18px rgba(0,0,0,0.7)' : '0 3px 6px rgba(0,0,0,0.5)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '26px', marginTop: '2px' }}>
            <div style={{ width: '5px', height: '3px', background: '#FEF08A', borderRadius: '1px', boxShadow: '0 0 4px #FEF08A' }} />
            <div style={{ width: '5px', height: '3px', background: '#FEF08A', borderRadius: '1px', boxShadow: '0 0 4px #FEF08A' }} />
          </div>
          <div style={{ width: '24px', height: '7px', background: carColor.glass, borderRadius: '2px', marginTop: '2px' }} />
          <div style={{ width: '22px', height: '18px', background: carColor.roof, borderRadius: '3px', marginTop: '1px' }} />
          <div style={{ width: '24px', height: '6px', background: carColor.glass, borderRadius: '2px', marginTop: '1px' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '26px', marginTop: '3px' }}>
            <div style={{ width: '5px', height: '2px', background: '#EF4444', borderRadius: '1px' }} />
            <div style={{ width: '5px', height: '2px', background: '#EF4444', borderRadius: '1px' }} />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          background: '#fff',
          padding: '16px',
          borderRadius: 'var(--radius-card)',
          border: '1px solid var(--color-border)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              padding: '3px',
              background: '#F4F4F5',
              borderRadius: '999px',
              border: '1px solid var(--color-border)',
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
                background: viewMode === '2d' ? 'var(--color-primary)' : 'transparent',
                color: viewMode === '2d' ? '#fff' : 'var(--color-text)',
                boxShadow: viewMode === '2d' ? 'var(--shadow-sm)' : 'none',
                transition: 'all 0.15s ease',
              }}
            >
              <Icon name="grid" size={14} />
              <span>2D Top-Down</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
                background: viewMode === '3d' ? 'var(--color-primary)' : 'transparent',
                color: viewMode === '3d' ? '#fff' : 'var(--color-text)',
                boxShadow: viewMode === '3d' ? 'var(--shadow-sm)' : 'none',
                transition: 'all 0.15s ease',
              }}
            >
              <Icon name="map" size={14} />
              <span>3D Isometric</span>
            </button>
          </div>

          <div style={{ height: '24px', width: '1px', background: 'var(--color-border)', margin: '0 4px' }} />

          <button
            type="button"
            onClick={() => setActiveCampusZoneId('all')}
            style={{
              padding: '6px 12px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              border: '1px solid',
              borderColor: activeCampusZoneId === 'all' ? 'var(--color-primary)' : 'var(--color-border)',
              background: activeCampusZoneId === 'all' ? 'var(--color-primary-tint)' : '#fff',
              color: activeCampusZoneId === 'all' ? 'var(--color-primary)' : 'var(--color-text)',
              transition: 'all 0.15s ease',
            }}
          >
            All Grounds ({slots.length})
          </button>
          {zones.map((zone) => {
            const isSelected = activeCampusZoneId === zone.id;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => setActiveCampusZoneId(zone.id)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: '1px solid',
                  borderColor: isSelected ? 'var(--color-primary)' : 'var(--color-border)',
                  background: isSelected ? 'var(--color-primary-tint)' : '#fff',
                  color: isSelected ? 'var(--color-primary)' : 'var(--color-text)',
                  transition: 'all 0.15s ease',
                }}
              >
                {zone.name} ({zone.availableSlots ?? 0} free)
              </button>
            );
          })}
        </div>

        {viewMode === '3d' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: 600 }}>3D Pitch:</span>
            <button
              type="button"
              onClick={() => setTiltAngle((prev) => Math.max(30, prev - 10))}
              title="Steeper top-down angle"
              style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--color-border)', background: '#fff', cursor: 'pointer', fontSize: '11px', fontWeight: 700 }}
            >
              Tilt Down
            </button>
            <button
              type="button"
              onClick={() => setTiltAngle((prev) => Math.min(75, prev + 10))}
              title="Higher perspective angle"
              style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--color-border)', background: '#fff', cursor: 'pointer', fontSize: '11px', fontWeight: 700 }}
            >
              Tilt Up
            </button>
            <button
              type="button"
              onClick={() => setRotationAngle((prev) => prev - 15)}
              title="Rotate Left"
              style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--color-border)', background: '#fff', cursor: 'pointer', fontSize: '11px', fontWeight: 700 }}
            >
              ↺ 15°
            </button>
            <button
              type="button"
              onClick={() => setRotationAngle((prev) => prev + 15)}
              title="Rotate Right"
              style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--color-border)', background: '#fff', cursor: 'pointer', fontSize: '11px', fontWeight: 700 }}
            >
              ↻ 15°
            </button>
            <button
              type="button"
              onClick={() => {
                setTiltAngle(54);
                setRotationAngle(-22);
                setZoomLevel(1);
              }}
              title="Reset 3D View"
              style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--color-border)', background: '#fff', cursor: 'pointer', fontSize: '11px', color: 'var(--color-primary)', fontWeight: 700 }}
            >
              Reset
            </button>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.max(0.7, z - 0.1))}
            style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid var(--color-border)', background: '#fff', cursor: 'pointer', fontWeight: 700 }}
            title="Zoom Out"
          >
            -
          </button>
          <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-text-muted)', minWidth: '36px', textAlign: 'center' }}>
            {Math.round(zoomLevel * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.min(1.5, z + 0.1))}
            style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid var(--color-border)', background: '#fff', cursor: 'pointer', fontWeight: 700 }}
            title="Zoom In"
          >
            +
          </button>
        </div>
      </div>

      <div
        style={{
          borderRadius: '16px',
          border: '2px solid #27272A',
          background: '#09090B',
          padding: '32px 20px',
          minHeight: '620px',
          boxShadow: 'var(--shadow-lg)',
          overflow: 'hidden',
          position: 'relative',
          perspective: viewMode === '3d' ? '1200px' : 'none',
        }}
      >
        <div
          style={{
            transformStyle: 'preserve-3d',
            transform:
              viewMode === '3d'
                ? `rotateX(${tiltAngle}deg) rotateZ(${rotationAngle}deg) scale(${zoomLevel * 0.92})`
                : `scale(${zoomLevel})`,
            transition: 'transform 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
            transformOrigin: 'center 40%',
            display: 'flex',
            flexDirection: 'column',
            gap: '32px',
            maxWidth: '1100px',
            margin: '0 auto',
            position: 'relative',
          }}
        >
          <div
            style={{
              background: '#18181B',
              borderRadius: '12px',
              border: '2px solid #3F3F46',
              padding: '16px 20px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              boxShadow: viewMode === '3d' ? '0 12px 24px rgba(0,0,0,0.6)' : 'none',
              transform: viewMode === '3d' ? 'translateZ(10px)' : 'none',
              transition: 'transform 0.4s ease',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10B981', boxShadow: '0 0 10px #10B981' }} />
                <h2 style={{ fontSize: '15px', fontWeight: 900, color: '#FFFFFF', margin: 0, letterSpacing: '0.5px' }}>
                  {activeZone ? activeZone.name.toUpperCase() : 'WMSU CAMPUS PARKING COMPLEX'} — {viewMode === '3d' ? '3D TOP-DOWN ISOMETRIC MODEL' : '2D TOP-DOWN ARCHITECTURAL PLAN'}
                </h2>
              </div>
              <p style={{ fontSize: '11px', color: '#A1A1AA', margin: '4px 0 0' }}>
                {activeZone ? activeZone.location : 'Western Mindanao State University · Real-time Bay Allocation & Sensor Tracking'}
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#27272A', padding: '6px 12px', borderRadius: '6px', border: '1px solid #3F3F46' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10B981' }} />
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#F4F4F5' }}>{availableCount} Free Bays</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#27272A', padding: '6px 12px', borderRadius: '6px', border: '1px solid #3F3F46' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-primary)' }} />
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#F4F4F5' }}>{occupancyPct}% Occupied</span>
              </div>
            </div>
          </div>

          <div
            style={{
              background: '#27272A',
              borderRadius: '10px',
              border: '2px solid #52525B',
              padding: '12px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              position: 'relative',
              boxShadow: viewMode === '3d' ? '0 16px 24px rgba(0,0,0,0.5)' : 'none',
              transform: viewMode === '3d' ? 'translateZ(15px)' : 'none',
              transition: 'transform 0.4s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '6px',
                  background: '#10B981',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 900,
                  fontSize: '11px',
                  boxShadow: '0 0 10px rgba(16, 185, 129, 0.4)',
                }}
              >
                IN
              </div>
              <div>
                <span style={{ fontSize: '11px', fontWeight: 900, color: '#10B981', textTransform: 'uppercase', letterSpacing: '0.8px', display: 'block' }}>
                  GATE 1 · ENTRY CONTROL POINT
                </span>
                <span style={{ fontSize: '10px', color: '#D4D4D8' }}>
                  RFID Scanner • Automated Barrier ➔
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ height: '4px', width: '28px', background: '#FACC15', borderRadius: '2px' }} />
              <span style={{ fontSize: '10px', fontWeight: 800, color: '#FACC15', letterSpacing: '1px', textTransform: 'uppercase' }}>
                MAIN TWO-WAY DRIVE AISLE (10 KM/H) ⇄
              </span>
              <span style={{ height: '4px', width: '28px', background: '#FACC15', borderRadius: '2px' }} />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '11px', fontWeight: 900, color: '#EF4444', textTransform: 'uppercase', letterSpacing: '0.8px', display: 'block' }}>
                  GATE 2 · CAMPUS EXIT
                </span>
                <span style={{ fontSize: '10px', color: '#D4D4D8' }}>
                  ➔ To Main Campus Perimeter Road
                </span>
              </div>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '6px',
                  background: '#EF4444',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 900,
                  fontSize: '11px',
                  boxShadow: '0 0 10px rgba(239, 68, 68, 0.4)',
                }}
              >
                OUT
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
            {Object.keys(groupedByPrefix).map((prefix) => {
              const sectionSlots = groupedByPrefix[prefix];
              const meta = getSectionMeta(prefix);

              return (
                <div
                  key={prefix}
                  style={{
                    background: '#1A1A1E',
                    borderRadius: '14px',
                    border: '2px solid #3F3F46',
                    padding: '20px',
                    position: 'relative',
                    boxShadow: viewMode === '3d' ? '0 20px 32px rgba(0,0,0,0.7)' : 'none',
                    transform: viewMode === '3d' ? 'translateZ(20px)' : 'none',
                    transition: 'transform 0.4s ease',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      marginBottom: '16px',
                      paddingBottom: '12px',
                      borderBottom: '1px solid #27272A',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div
                        style={{
                          width: '30px',
                          height: '30px',
                          borderRadius: '8px',
                          background: meta.curbColor,
                          color: '#FFFFFF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: `0 0 10px ${meta.curbColor}44`,
                        }}
                      >
                        <Icon name={meta.icon} size={16} />
                      </div>
                      <div>
                        <h3 style={{ fontSize: '14px', fontWeight: 900, color: '#FFFFFF', margin: 0, letterSpacing: '0.5px' }}>
                          {meta.title}
                        </h3>
                        <p style={{ fontSize: '11px', color: '#A1A1AA', margin: '2px 0 0' }}>
                          {meta.subtitle}
                        </p>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '11px' }}>
                      <span style={{ color: '#10B981', fontWeight: 800 }}>
                        {sectionSlots.filter((s) => s.status === 'available').length} Free
                      </span>
                      <span style={{ color: '#52525B' }}>•</span>
                      <span style={{ color: '#E4E4E7', fontWeight: 600 }}>
                        {sectionSlots.length} Stalls
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(78px, 1fr))',
                      gap: '12px 10px',
                      padding: '12px 8px',
                    }}
                  >
                    {sectionSlots.map((slot) => {
                      const matchesFilter = isSlotMatchingFilter(slot);
                      const isSelected = selectedSlot?.id === slot.id;
                      const isOccupied = slot.status === 'occupied';
                      const isAvailable = slot.status === 'available';
                      const isReserved = slot.status === 'reserved';
                      const isMaintenance = slot.status === 'maintenance';

                      let stallBorder = '#22C55E';
                      let stallFill = 'rgba(34, 197, 94, 0.15)';
                      let stallText = '#4ADE80';
                      let statusText = 'FREE';

                      if (isReserved) {
                        stallBorder = 'var(--color-primary)';
                        stallFill = 'rgba(166, 25, 46, 0.25)';
                        stallText = '#FCA5A5';
                        statusText = 'RSVD';
                      } else if (isOccupied) {
                        stallBorder = '#52525B';
                        stallFill = 'rgba(63, 63, 70, 0.35)';
                        stallText = '#D4D4D8';
                        statusText = 'PARKED';
                      } else if (isMaintenance) {
                        stallBorder = '#F59E0B';
                        stallFill = 'rgba(245, 158, 11, 0.25)';
                        stallText = '#FCD34D';
                        statusText = 'MAINT';
                      }

                      return (
                        <div
                          key={slot.id}
                          style={{
                            position: 'relative',
                            perspective: viewMode === '3d' ? '600px' : 'none',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectSlot(slot)}
                            onMouseEnter={() => setHoveredSlot(slot)}
                            onMouseLeave={() => setHoveredSlot(null)}
                            title={`Slot ${slot.slotNumber} • ${slot.vehicleType.toUpperCase()} • ${slot.status.toUpperCase()}`}
                            style={{
                              position: 'relative',
                              width: '100%',
                              minHeight: '84px',
                              borderRadius: '8px',
                              background: stallFill,
                              border: `2px solid ${isSelected ? '#FFFFFF' : stallBorder}`,
                              borderBottom: `4px solid ${isSelected ? '#FFFFFF' : stallBorder}`,
                              boxShadow: isSelected
                                ? '0 0 16px rgba(255, 255, 255, 0.9)'
                                : isAvailable
                                ? '0 2px 8px rgba(34, 197, 94, 0.25)'
                                : '0 2px 6px rgba(0,0,0,0.4)',
                              cursor: 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '6px 4px',
                              opacity: matchesFilter ? 1 : 0.2,
                              transform:
                                viewMode === '3d'
                                  ? isSelected
                                    ? 'translateZ(26px) scale(1.08)'
                                    : 'translateZ(10px)'
                                  : isSelected
                                  ? 'scale(1.05)'
                                  : 'none',
                              transition: 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.15s ease',
                              color: stallText,
                              userSelect: 'none',
                              overflow: 'visible',
                            }}
                          >
                            <div
                              style={{
                                width: '44px',
                                height: '4px',
                                background: meta.curbColor,
                                borderRadius: '2px',
                                boxShadow: viewMode === '3d' ? '0 2px 4px rgba(0,0,0,0.6)' : 'none',
                              }}
                            />

                            {isOccupied && renderParkedVehicle(slot, viewMode === '3d')}

                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                width: '100%',
                                padding: '0 4px',
                                fontSize: '10px',
                                fontWeight: 800,
                                zIndex: 2,
                              }}
                            >
                              <span>{slot.vehicleType === 'pwd' ? '♿' : slot.vehicleType === 'motorcycle' ? '🏍️' : '🚗'}</span>
                              <span style={{ fontSize: '9px', opacity: 0.85 }}>{statusText}</span>
                            </div>

                            <div
                              style={{
                                fontSize: '13px',
                                fontWeight: 900,
                                letterSpacing: '0.5px',
                                color: '#FFFFFF',
                                textShadow: '0 1px 3px rgba(0,0,0,0.8)',
                                zIndex: 2,
                              }}
                            >
                              {slot.slotNumber}
                            </div>

                            <div
                              style={{
                                width: '100%',
                                height: '2px',
                                background: 'dashed #52525B',
                                opacity: 0.6,
                              }}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div
            style={{
              background: '#18181B',
              borderRadius: '12px',
              border: '2px solid #3F3F46',
              padding: '14px 20px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              fontSize: '11px',
              color: '#D4D4D8',
              boxShadow: viewMode === '3d' ? '0 12px 20px rgba(0,0,0,0.5)' : 'none',
              transform: viewMode === '3d' ? 'translateZ(12px)' : 'none',
              transition: 'transform 0.4s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 800, color: '#A1A1AA', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                LIVE MAP LEGEND:
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '14px', height: '14px', borderRadius: '3px', background: 'rgba(34, 197, 94, 0.3)', border: '2px solid #22C55E' }} />
                <span>Available ({availableCount})</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '14px', height: '14px', borderRadius: '3px', background: 'rgba(166, 25, 46, 0.4)', border: '2px solid var(--color-primary)' }} />
                <span>Reserved ({reservedCount})</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '14px', height: '14px', borderRadius: '3px', background: 'rgba(63, 63, 70, 0.4)', border: '2px solid #71717A' }} />
                <span>Occupied ({occupiedCount})</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '14px', height: '14px', borderRadius: '3px', background: 'rgba(245, 158, 11, 0.3)', border: '2px solid #F59E0B' }} />
                <span>Maintenance ({maintenanceCount})</span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: '#71717A' }}>Mode:</span>
              <span style={{ color: '#10B981', fontWeight: 800 }}>
                {viewMode === '3d' ? '3D ISOMETRIC TOP-DOWN' : '2D TOP-DOWN ORTHOGONAL'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
