import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Slot, Zone } from '../../services/api';
import { Icon } from './Icon';
import { loadGoogleMaps } from '../../utils/googleMapsLoader';

interface CarParkMapProps {
  slots: Slot[];
  zones: Zone[];
  selectedSlot: Slot | null;
  onSelectSlot: (slot: Slot) => void;
  filterVehicleType?: string;
  filterStatus?: string;
  searchQuery?: string;
}

type BaseMapType = 'satellite' | 'hybrid' | 'roadmap';

const STATUS_COLORS: Record<
  string,
  { stroke: string; fill: string; label: string; badgeBg: string; badgeText: string }
> = {
  available: {
    stroke: '#2E7D32',
    fill: '#2E7D32',
    label: 'Available',
    badgeBg: '#DCFCE7',
    badgeText: '#166534',
  },
  reserved: {
    stroke: '#A6192E',
    fill: '#A6192E',
    label: 'Reserved',
    badgeBg: 'var(--color-primary-tint)',
    badgeText: 'var(--color-primary)',
  },
  occupied: {
    stroke: '#52525B',
    fill: '#52525B',
    label: 'Occupied',
    badgeBg: '#F4F4F5',
    badgeText: '#27272A',
  },
  maintenance: {
    stroke: '#F2A900',
    fill: '#F2A900',
    label: 'Maintenance',
    badgeBg: '#FEF3C7',
    badgeText: '#B45309',
  },
};

export const CarParkMap: React.FC<CarParkMapProps> = ({
  slots,
  zones,
  selectedSlot,
  onSelectSlot,
  filterVehicleType = 'all',
  filterStatus = 'all',
  searchQuery = '',
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapsApiRef = useRef<typeof google.maps | null>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const overlaysRef = useRef<Array<google.maps.Polygon | google.maps.Polyline | google.maps.Marker>>([]);

  const [activeCampusId, setActiveCampusId] = useState<number>(() => {
    return zones.length > 0 ? zones[0].id : 1;
  });

  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [baseMap, setBaseMap] = useState<BaseMapType>('hybrid');
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [tiltAngle, setTiltAngle] = useState<number>(42);
  const [rotationAngle, setRotationAngle] = useState<number>(-8);
  const [hoveredSlot, setHoveredSlot] = useState<Slot | null>(null);
  const [mapReady, setMapReady] = useState<boolean>(false);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (zones.length > 0 && !zones.some((z) => z.id === activeCampusId)) {
      setActiveCampusId(zones[0].id);
    }
  }, [zones, activeCampusId]);

  const activeZone = useMemo(() => {
    return zones.find((z) => z.id === activeCampusId) || zones[0] || null;
  }, [zones, activeCampusId]);

  const zoneSlots = useMemo(() => {
    if (!activeZone) return [];
    return slots.filter((s) => s.zoneId === activeZone.id);
  }, [slots, activeZone]);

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

  const availableCount = zoneSlots.filter((s) => s.status === 'available').length;
  const reservedCount = zoneSlots.filter((s) => s.status === 'reserved').length;
  const occupiedCount = zoneSlots.filter((s) => s.status === 'occupied').length;
  const maintenanceCount = zoneSlots.filter((s) => s.status === 'maintenance').length;
  const totalCount = zoneSlots.length;

  const baseLat = activeZone?.latitude || (activeCampusId === 2 ? 6.9139 : 6.9135);
  const baseLng = activeZone?.longitude || (activeCampusId === 2 ? 122.0626 : 122.0608);

  const clearMapOverlays = () => {
    overlaysRef.current.forEach((item) => item.setMap(null));
    overlaysRef.current = [];
  };

  useEffect(() => {
    let isCancelled = false;

    loadGoogleMaps()
      .then((maps) => {
        if (isCancelled || !mapContainerRef.current) return;

        mapsApiRef.current = maps;

        if (!mapInstanceRef.current) {
          const map = new maps.Map(mapContainerRef.current, {
            center: { lat: baseLat, lng: baseLng },
            zoom: 19,
            maxZoom: 21,
            minZoom: 16,
            mapTypeId: baseMap,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,
            zoomControl: true,
            tilt: 0,
          });
          mapInstanceRef.current = map;
          setMapReady(true);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          setMapError(err instanceof Error ? err.message : 'Unable to load Google Maps');
        }
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      clearMapOverlays();
      mapInstanceRef.current = null;
      mapsApiRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.setMapTypeId(baseMap);
  }, [baseMap, mapReady]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.panTo({ lat: baseLat, lng: baseLng });
    map.setZoom(19);
  }, [baseLat, baseLng, mapReady]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.setTilt(viewMode === '3d' ? 45 : 0);
  }, [viewMode, mapReady]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const maps = mapsApiRef.current;
    if (!map || !maps || !mapReady) return;

    clearMapOverlays();

    if (!showOverlay) {
      setHoveredSlot(null);
      return;
    }

    const isZoneA = activeCampusId === 1 || (activeZone && activeZone.name.includes('A'));

    const stallWidth = 0.000032;
    const stallHeight = 0.000055;
    const aisleWidth = 0.000065;
    const colSpacing = 0.000045;

    const totalGridRows = 10;
    const totalGridCols = isZoneA ? 18 : 10;

    const totalLotHeight =
      (totalGridRows - 1) * stallHeight + Math.floor((totalGridRows - 1) / 2) * aisleWidth;
    const totalLotWidth =
      (totalGridCols - 1) * stallWidth + Math.floor((totalGridCols - 1) / 6) * colSpacing;

    const startLat = baseLat + totalLotHeight * 0.45;
    const startLng = baseLng - totalLotWidth * 0.5;

    const perimeterCoords: google.maps.LatLngLiteral[] = [
      { lat: startLat + 0.00008, lng: startLng - 0.00006 },
      { lat: startLat + 0.00008, lng: startLng + totalLotWidth + 0.00006 },
      { lat: startLat - totalLotHeight - 0.00008, lng: startLng + totalLotWidth + 0.00006 },
      { lat: startLat - totalLotHeight - 0.00008, lng: startLng - 0.00006 },
    ];

    const perimeterPolygon = new maps.Polygon({
      paths: perimeterCoords,
      strokeColor: '#A6192E',
      strokeOpacity: 0.7,
      strokeWeight: 2,
      fillColor: '#18181B',
      fillOpacity: 0.15,
      clickable: false,
      map,
    });
    overlaysRef.current.push(perimeterPolygon);

    zoneSlots.forEach((slot) => {
      const row = slot.layoutRow || 1;
      const col = slot.layoutCol || 1;

      const rowOffset = (row - 1) * stallHeight + Math.floor((row - 1) / 2) * aisleWidth;
      const colOffset = (col - 1) * stallWidth + Math.floor((col - 1) / 6) * colSpacing;

      const centerLat = startLat - rowOffset;
      const centerLng = startLng + colOffset;

      const halfH = stallHeight * 0.44;
      const halfW = stallWidth * 0.44;

      const stallCoords: google.maps.LatLngLiteral[] = [
        { lat: centerLat + halfH, lng: centerLng - halfW },
        { lat: centerLat + halfH, lng: centerLng + halfW },
        { lat: centerLat - halfH, lng: centerLng + halfW },
        { lat: centerLat - halfH, lng: centerLng - halfW },
      ];

      const matchesFilter = isSlotMatchingFilter(slot);
      const isSelected = selectedSlot?.id === slot.id;
      const statusMeta = STATUS_COLORS[slot.status] || STATUS_COLORS.available;

      const stallPolygon = new maps.Polygon({
        paths: stallCoords,
        strokeColor: isSelected ? '#EAB308' : statusMeta.stroke,
        strokeOpacity: matchesFilter ? 1 : 0.25,
        strokeWeight: isSelected ? 3 : 1.5,
        fillColor: statusMeta.fill,
        fillOpacity: matchesFilter ? (isSelected ? 0.78 : 0.48) : 0.1,
        clickable: true,
        zIndex: isSelected ? 3 : 1,
        map,
      });

      stallPolygon.addListener('click', () => {
        onSelectSlot(slot);
      });
      stallPolygon.addListener('mouseover', () => {
        setHoveredSlot(slot);
      });
      stallPolygon.addListener('mouseout', () => {
        setHoveredSlot((prev) => (prev?.id === slot.id ? null : prev));
      });

      overlaysRef.current.push(stallPolygon);

      const shortLabel = slot.slotNumber.split('-')[1] || slot.slotNumber;
      const labelMarker = new maps.Marker({
        position: { lat: centerLat, lng: centerLng },
        map,
        clickable: true,
        zIndex: isSelected ? 4 : 2,
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: 0,
        },
        label: {
          text: shortLabel,
          color: matchesFilter ? '#ffffff' : 'rgba(255,255,255,0.4)',
          fontSize: '9px',
          fontWeight: '700',
        },
      });

      labelMarker.addListener('click', () => {
        onSelectSlot(slot);
      });
      labelMarker.addListener('mouseover', () => {
        setHoveredSlot(slot);
      });
      labelMarker.addListener('mouseout', () => {
        setHoveredSlot((prev) => (prev?.id === slot.id ? null : prev));
      });

      overlaysRef.current.push(labelMarker);
    });
  }, [
    activeZone,
    zoneSlots,
    selectedSlot,
    filterVehicleType,
    filterStatus,
    searchQuery,
    activeCampusId,
    showOverlay,
    mapReady,
    baseLat,
    baseLng,
  ]);

  const handleResetCamera = () => {
    setTiltAngle(42);
    setRotationAngle(-8);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.panTo({ lat: baseLat, lng: baseLng });
      mapInstanceRef.current.setZoom(19);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          background: '#fff',
          padding: '12px 16px',
          borderRadius: 'var(--radius-card)',
          border: '1px solid var(--color-border)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 800,
              textTransform: 'uppercase',
              color: 'var(--color-text-muted)',
              letterSpacing: '0.05em',
            }}
          >
            Campus Grounds:
          </span>
          {zones.map((zone) => {
            const isActive = zone.id === activeCampusId;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => setActiveCampusId(zone.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  borderRadius: '9999px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: isActive ? '1px solid var(--color-primary)' : '1px solid var(--color-border)',
                  background: isActive ? 'var(--color-primary)' : '#fff',
                  color: isActive ? '#fff' : 'var(--color-text)',
                  boxShadow: isActive ? '0 2px 6px rgba(166, 25, 46, 0.25)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                <Icon name="map" size={13} />
                <span>{zone.name}</span>
                <span
                  style={{
                    background: isActive ? 'rgba(255,255,255,0.25)' : 'var(--color-background)',
                    padding: '1px 6px',
                    borderRadius: '9999px',
                    fontSize: '10px',
                    fontWeight: 700,
                  }}
                >
                  {zone.capacity} slots
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            aria-pressed={showOverlay}
            onClick={() => setShowOverlay((prev) => !prev)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '8px',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              border: showOverlay ? '1px solid var(--color-primary)' : '1px solid var(--color-border)',
              background: showOverlay ? 'var(--color-primary-tint)' : '#fff',
              color: showOverlay ? 'var(--color-primary)' : 'var(--color-text)',
              transition: 'all 0.15s ease',
            }}
          >
            <Icon name="eye" size={13} />
            <span>{showOverlay ? 'Hide Overlay' : 'Show Overlay'}</span>
          </button>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              background: 'var(--color-background)',
              padding: '2px',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                border: 'none',
                background: viewMode === '2d' ? '#fff' : 'transparent',
                color: viewMode === '2d' ? 'var(--color-primary)' : 'var(--color-text-muted)',
                boxShadow: viewMode === '2d' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
              }}
            >
              <Icon name="grid" size={13} />
              <span>2D</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                border: 'none',
                background: viewMode === '3d' ? '#fff' : 'transparent',
                color: viewMode === '3d' ? 'var(--color-primary)' : 'var(--color-text-muted)',
                boxShadow: viewMode === '3d' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
              }}
            >
              <Icon name="car" size={13} />
              <span>3D</span>
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              background: 'var(--color-background)',
              padding: '2px',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
            }}
          >
            {(
              [
                { id: 'hybrid', label: 'Hybrid' },
                { id: 'satellite', label: 'Satellite' },
                { id: 'roadmap', label: 'Street' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setBaseMap(item.id)}
                style={{
                  padding: '4px 8px',
                  borderRadius: '6px',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: 'none',
                  background: baseMap === item.id ? '#fff' : 'transparent',
                  color: baseMap === item.id ? 'var(--color-text)' : 'var(--color-text-muted)',
                  boxShadow: baseMap === item.id ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          {viewMode === '3d' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <button
                type="button"
                onClick={() => setTiltAngle((prev) => Math.min(60, prev + 6))}
                title="Tilt Camera Down"
                style={{
                  padding: '4px 8px',
                  borderRadius: '6px',
                  border: '1px solid var(--color-border)',
                  background: '#fff',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Tilt +
              </button>
              <button
                type="button"
                onClick={() => setTiltAngle((prev) => Math.max(18, prev - 6))}
                title="Tilt Camera Up"
                style={{
                  padding: '4px 8px',
                  borderRadius: '6px',
                  border: '1px solid var(--color-border)',
                  background: '#fff',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Tilt -
              </button>
              <button
                type="button"
                onClick={() => setRotationAngle((prev) => prev - 15)}
                title="Rotate Left"
                style={{
                  padding: '4px 8px',
                  borderRadius: '6px',
                  border: '1px solid var(--color-border)',
                  background: '#fff',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                ↺
              </button>
              <button
                type="button"
                onClick={() => setRotationAngle((prev) => prev + 15)}
                title="Rotate Right"
                style={{
                  padding: '4px 8px',
                  borderRadius: '6px',
                  border: '1px solid var(--color-border)',
                  background: '#fff',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                ↻
              </button>
              <button
                type="button"
                onClick={handleResetCamera}
                title="Reset Camera"
                style={{
                  padding: '4px 8px',
                  borderRadius: '6px',
                  border: '1px solid var(--color-border)',
                  background: '#fff',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Reset
              </button>
            </div>
          )}
        </div>
      </div>

      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '620px',
          borderRadius: 'var(--radius-card)',
          overflow: 'hidden',
          border: '1px solid var(--color-border)',
          background: '#18181B',
          boxShadow: 'var(--shadow-card)',
          perspective: viewMode === '3d' ? '1200px' : 'none',
          perspectiveOrigin: '50% 65%',
        }}
      >
        {mapError ? (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#E4E4E7',
              fontSize: '13px',
              padding: '24px',
              textAlign: 'center',
              gap: '8px',
            }}
          >
            <Icon name="warning" size={24} />
            <span>{mapError}</span>
          </div>
        ) : (
          <div
            ref={mapContainerRef}
            style={{
              width: '100%',
              height: '100%',
              transform:
                viewMode === '3d'
                  ? `rotateX(${tiltAngle}deg) rotateZ(${rotationAngle}deg)`
                  : 'none',
              transformStyle: 'preserve-3d',
              transition: 'transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)',
              zIndex: 1,
            }}
          />
        )}

        {showOverlay && (
          <div
            data-testid="slots-availability-overlay"
            style={{
              position: 'absolute',
              bottom: '16px',
              left: '16px',
              zIndex: 10,
              background: 'rgba(255, 255, 255, 0.94)',
              backdropFilter: 'blur(8px)',
              borderRadius: '10px',
              padding: '10px 14px',
              border: '1px solid var(--color-border)',
              boxShadow: '0 4px 12px rgba(0,0,0,0.14)',
              fontSize: '12px',
              color: 'var(--color-text)',
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: availableCount > 0 ? '#2E7D32' : '#A6192E',
                  display: 'inline-block',
                }}
              />
              <span style={{ fontWeight: 800, fontSize: '13px', color: '#2E7D32' }}>
                {availableCount}
              </span>
              <span style={{ color: 'var(--color-text-muted)', fontWeight: 600 }}>
                / {totalCount} available
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '11px',
                color: 'var(--color-text-muted)',
                borderLeft: '1px solid var(--color-border)',
                paddingLeft: '12px',
              }}
            >
              <span>
                Reserved: <strong style={{ color: 'var(--color-primary)' }}>{reservedCount}</strong>
              </span>
              <span>
                Occupied: <strong style={{ color: '#3F3F46' }}>{occupiedCount}</strong>
              </span>
              {maintenanceCount > 0 && (
                <span>
                  Maint: <strong style={{ color: '#B45309' }}>{maintenanceCount}</strong>
                </span>
              )}
            </div>
          </div>
        )}

        {showOverlay && hoveredSlot && (
          <div
            data-testid="hovered-slot-overlay"
            style={{
              position: 'absolute',
              top: '16px',
              left: '16px',
              zIndex: 10,
              background: 'rgba(255, 255, 255, 0.96)',
              backdropFilter: 'blur(8px)',
              borderRadius: '10px',
              padding: '8px 12px',
              border: '1px solid var(--color-primary)',
              boxShadow: '0 4px 12px rgba(0,0,0,0.16)',
              fontSize: '12px',
              color: 'var(--color-text)',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              pointerEvents: 'none',
            }}
          >
            <span style={{ fontWeight: 800, color: 'var(--color-primary)' }}>
              Slot {hoveredSlot.slotNumber}
            </span>
            <span
              style={{
                fontSize: '10px',
                fontWeight: 700,
                textTransform: 'uppercase',
                padding: '2px 7px',
                borderRadius: '9999px',
                background: (STATUS_COLORS[hoveredSlot.status] || STATUS_COLORS.available).badgeBg,
                color: (STATUS_COLORS[hoveredSlot.status] || STATUS_COLORS.available).badgeText,
              }}
            >
              {hoveredSlot.status}
            </span>
            <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>
              {hoveredSlot.vehicleType === 'pwd' ? 'PWD' : hoveredSlot.vehicleType}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
