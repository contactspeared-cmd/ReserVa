import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Icon } from './Icon';
import { loadGoogleMaps } from '../../utils/googleMapsLoader';

export const CAMPUS_COORDINATES = {
  A: { lat: 6.912794, lng: 122.060675 },
  B: { lat: 6.912679, lng: 122.063213 },
};

function isCampusBZone(zone) {
  return zone.id === 2 || /\bcampus\s*b\b|\bzone\s*b\b/i.test(zone.name);
}

export function getZoneCoordinates(zone) {
  if (typeof zone.latitude === 'number' && typeof zone.longitude === 'number') {
    return { lat: zone.latitude, lng: zone.longitude };
  }
  return isCampusBZone(zone) ? CAMPUS_COORDINATES.B : CAMPUS_COORDINATES.A;
}

export const CarParkMap = ({
  slots,
  zones,
  onSelectCampus,
}) => {
  const mapContainerRef = useRef(null);
  const mapsApiRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef([]);

  const [activeCampusId, setActiveCampusId] = useState(() => {
    return zones.length > 0 ? zones[0].id : 1;
  });

  const [viewMode, setViewMode] = useState('2d');
  const [baseMap, setBaseMap] = useState('hybrid');
  const [tiltAngle, setTiltAngle] = useState(42);
  const [rotationAngle, setRotationAngle] = useState(-8);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(null);

  useEffect(() => {
    if (zones.length > 0 && !zones.some((z) => z.id === activeCampusId)) {
      setActiveCampusId(zones[0].id);
    }
  }, [zones, activeCampusId]);

  const initialCenter = useMemo(() => {
    if (zones.length === 0) {
      return {
        lat: (CAMPUS_COORDINATES.A.lat + CAMPUS_COORDINATES.B.lat) / 2,
        lng: (CAMPUS_COORDINATES.A.lng + CAMPUS_COORDINATES.B.lng) / 2,
      };
    }
    const coords = zones.map(getZoneCoordinates);
    const sum = coords.reduce(
      (acc, c) => ({ lat: acc.lat + c.lat, lng: acc.lng + c.lng }),
      { lat: 0, lng: 0 }
    );
    return {
      lat: sum.lat / coords.length,
      lng: sum.lng / coords.length,
    };
  }, [zones]);

  const clearMarkers = () => {
    markersRef.current.forEach((marker) => marker.setMap(null));
    markersRef.current = [];
  };

  useEffect(() => {
    let isCancelled = false;

    loadGoogleMaps()
      .then((maps) => {
        if (isCancelled || !mapContainerRef.current) return;

        mapsApiRef.current = maps;

        if (!mapInstanceRef.current) {
          const map = new maps.Map(mapContainerRef.current, {
            center: initialCenter,
            zoom: zones.length > 1 ? 17 : 18,
            maxZoom: 21,
            minZoom: 15,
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
      clearMarkers();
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
    map.setTilt(viewMode === '3d' ? 45 : 0);
  }, [viewMode, mapReady]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const maps = mapsApiRef.current;
    if (!map || !maps || !mapReady) return;

    clearMarkers();

    zones.forEach((zone) => {
      const position = getZoneCoordinates(zone);
      const zoneSlots = slots.filter((s) => s.zoneId === zone.id);
      const availableCount =
        zoneSlots.length > 0
          ? zoneSlots.filter((s) => s.status === 'available').length
          : zone.availableSlots ?? 0;
      const totalCount =
        zoneSlots.length > 0 ? zoneSlots.length : zone.totalSlots || zone.capacity;
      const isActive = zone.id === activeCampusId;
      const campusLabel = isCampusBZone(zone) ? 'B' : 'A';

      const marker = new maps.Marker({
        position,
        map,
        clickable: true,
        title: `${zone.name} (${availableCount}/${totalCount} available) - Click to book`,
        zIndex: isActive ? 3 : 2,
        label: {
          text: campusLabel,
          color: '#ffffff',
          fontSize: '13px',
          fontWeight: '800',
        },
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: isActive ? 17 : 15,
          fillColor: isActive ? '#A6192E' : '#18181B',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2.5,
        },
      });

      marker.addListener('click', () => {
        setActiveCampusId(zone.id);
        onSelectCampus?.(zone);
      });

      markersRef.current.push(marker);
    });
  }, [zones, slots, activeCampusId, mapReady, onSelectCampus]);

  const handleFocusCampus = (zone) => {
    setActiveCampusId(zone.id);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.panTo(getZoneCoordinates(zone));
      mapInstanceRef.current.setZoom(18);
    }
  };

  const handleResetCamera = () => {
    setTiltAngle(42);
    setRotationAngle(-8);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.panTo(initialCenter);
      mapInstanceRef.current.setZoom(zones.length > 1 ? 17 : 18);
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
                onClick={() => handleFocusCampus(zone)}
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
            {[
              { id: 'hybrid', label: 'Hybrid' },
              { id: 'satellite', label: 'Satellite' },
              { id: 'roadmap', label: 'Street' },
            ].map((item) => (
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

        <div
          data-testid="map-pin-hint"
          style={{
            position: 'absolute',
            bottom: '16px',
            left: '16px',
            zIndex: 10,
            background: 'rgba(255, 255, 255, 0.94)',
            backdropFilter: 'blur(8px)',
            borderRadius: '10px',
            padding: '8px 14px',
            border: '1px solid var(--color-border)',
            boxShadow: '0 4px 12px rgba(0,0,0,0.14)',
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--color-text)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            pointerEvents: 'none',
          }}
        >
          <Icon name="map" size={14} />
          <span>Click a campus pin (A or B) to book a parking slot</span>
        </div>
      </div>
    </div>
  );
};
