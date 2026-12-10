import React, { useEffect, useRef, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { Badge } from './Badge';
import { Button } from './Button';
import { loadGoogleMaps } from '../../utils/googleMapsLoader';

const METERS_PER_DEG_LAT = 111320;

/** Bay geometry for the slot overlay (metres / degrees). Tunable per campus. */
export const SLOT_LAYOUT = {
  bayWidthM: 2.6,
  bayLengthM: 5.2,
  colGapM: 0.15,
  rowGapM: 7.4,
  angleDeg: 0,
  originOffsetM: { x: -13, y: -18 },
};

export const SLOT_STATUS_STYLE = {
  available: { fill: '#16A34A', stroke: '#15803D', label: 'Available' },
  reserved: { fill: '#A6192E', stroke: '#7A1020', label: 'Reserved' },
  occupied: { fill: '#52525B', stroke: '#3F3F46', label: 'Occupied' },
  maintenance: { fill: '#F59E0B', stroke: '#B45309', label: 'Maintenance' },
};

/**
 * Corners of one parking bay in lat/lng, laid out from the zone anchor using
 * the slot's layout row/column (rows of bays separated by a drive aisle).
 */
export function slotPolygonPath(anchor, slot, layout = SLOT_LAYOUT) {
  const row = Math.max(0, (slot.layoutRow || 1) - 1);
  const col = Math.max(0, (slot.layoutCol || 1) - 1);
  const angle = (layout.angleDeg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const x0 = layout.originOffsetM.x + col * (layout.bayWidthM + layout.colGapM);
  const y0 = layout.originOffsetM.y + row * layout.rowGapM;
  const corners = [
    [x0, y0],
    [x0 + layout.bayWidthM, y0],
    [x0 + layout.bayWidthM, y0 + layout.bayLengthM],
    [x0, y0 + layout.bayLengthM],
  ];
  const metersPerDegLng = METERS_PER_DEG_LAT * Math.cos((anchor.lat * Math.PI) / 180);

  return corners.map(([x, y]) => {
    const rotatedX = x * cos - y * sin;
    const rotatedY = x * sin + y * cos;
    return {
      lat: anchor.lat + rotatedY / METERS_PER_DEG_LAT,
      lng: anchor.lng + rotatedX / metersPerDegLng,
    };
  });
}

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

export const CAMPUS_LANDMARKS = [
  { name: 'WMSU Main Gate', lat: 6.91215, lng: 122.06115 },
  { name: 'WMSU Museum & CED', lat: 6.91305, lng: 122.06045 },
  { name: 'Science & ILS Quad', lat: 6.91295, lng: 122.06305 },
];

export function getGoogleMapsDirectionsUrl(zone) {
  const { lat, lng } = getZoneCoordinates(zone);
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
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
  const landmarkMarkersRef = useRef([]);
  const slotOverlaysRef = useRef([]);
  const navigate = useNavigate();

  const [activeCampusId, setActiveCampusId] = useState(() => {
    return zones.length > 0 ? zones[0].id : 1;
  });

  const [selectedSlot, setSelectedSlot] = useState(null);
  const [showLandmarks, setShowLandmarks] = useState(true);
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

  const clearLandmarkMarkers = () => {
    landmarkMarkersRef.current.forEach((marker) => marker.setMap(null));
    landmarkMarkersRef.current = [];
  };

  const clearSlotOverlays = () => {
    slotOverlaysRef.current.forEach((polygon) => polygon.setMap(null));
    slotOverlaysRef.current = [];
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
            mapTypeId: 'hybrid',
            mapTypeControl: false,
            streetViewControl: true,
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
      clearLandmarkMarkers();
      clearSlotOverlays();
      mapInstanceRef.current = null;
      mapsApiRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const maps = mapsApiRef.current;
    if (!map || !maps || !mapReady) return;

    map.setOptions?.({
      styles: showLandmarks
        ? []
        : [{ featureType: 'poi', stylers: [{ visibility: 'off' }] }],
    });

    clearLandmarkMarkers();

    if (showLandmarks) {
      CAMPUS_LANDMARKS.forEach((landmark) => {
        const landmarkMarker = new maps.Marker({
          position: { lat: landmark.lat, lng: landmark.lng },
          map,
          clickable: false,
          title: landmark.name,
          zIndex: 1,
          label: {
            text: landmark.name,
            color: '#3F3F46',
            fontSize: '11px',
            fontWeight: '700',
          },
          icon: {
            path: maps.SymbolPath.CIRCLE,
            scale: 5,
            fillColor: '#52525B',
            fillOpacity: 0.9,
            strokeColor: '#ffffff',
            strokeWeight: 1.5,
          },
        });
        landmarkMarkersRef.current.push(landmarkMarker);
      });
    }
  }, [showLandmarks, mapReady]);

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

  // Draw an outlined parking bay for every slot of the active campus,
  // coloured by status so the map matches the legend.
  useEffect(() => {
    const map = mapInstanceRef.current;
    const maps = mapsApiRef.current;
    if (!map || !maps || !mapReady) return;

    clearSlotOverlays();

    const activeZone = zones.find((z) => z.id === activeCampusId);
    if (!activeZone) return;

    const anchor = getZoneCoordinates(activeZone);
    const zoneSlots = slots.filter((s) => s.zoneId === activeZone.id);

    zoneSlots.forEach((slot) => {
      const statusKey = (slot.status || 'available').toLowerCase();
      const style = SLOT_STATUS_STYLE[statusKey] || SLOT_STATUS_STYLE.available;

      const polygon = new maps.Polygon({
        paths: slotPolygonPath(anchor, slot),
        strokeColor: style.stroke,
        strokeOpacity: 1,
        strokeWeight: 2,
        fillColor: style.fill,
        fillOpacity: 0.3,
        map,
        clickable: true,
        zIndex: 5,
      });

      polygon.addListener('click', () => setSelectedSlot(slot));
      slotOverlaysRef.current.push(polygon);
    });
  }, [slots, zones, activeCampusId, mapReady]);

  const handleFocusCampus = (zone) => {
    setActiveCampusId(zone.id);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.panTo(getZoneCoordinates(zone));
      mapInstanceRef.current.setZoom(18);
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
                  {(() => {
                    const zs = slots.filter((sl) => sl.zoneId === zone.id);
                    const total = zs.length || zone.totalSlots || zone.capacity;
                    const free = zs.length ? zs.filter((sl) => sl.status === 'available').length : zone.availableSlots ?? 0;
                    return `${free}/${total} free`;
                  })()}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setShowLandmarks((prev) => !prev)}
            aria-pressed={showLandmarks}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
              border: showLandmarks ? '1px solid var(--color-primary)' : '1px solid var(--color-border)',
              background: showLandmarks ? 'var(--color-primary-tint)' : '#fff',
              color: showLandmarks ? 'var(--color-primary)' : 'var(--color-text)',
              transition: 'all 0.15s ease',
            }}
          >
            <Icon name="map" size={13} />
            <span>{showLandmarks ? 'Hide Landmarks' : 'Show Landmarks'}</span>
          </button>
        </div>
      </div>

      <div
        style={{
          position: 'relative',
          width: '100%',
          height: 'clamp(280px, 48vh, 440px)',
          borderRadius: 'var(--radius-card)',
          overflow: 'hidden',
          border: '1px solid var(--color-border)',
          background: '#18181B',
          boxShadow: 'var(--shadow-card)',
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
          <span>Click a parking bay outline to view or book that slot</span>
        </div>

        <div
          aria-label="Map legend"
          style={{
            position: 'absolute',
            right: '16px',
            bottom: '16px',
            zIndex: 10,
            background: 'rgba(255, 255, 255, 0.94)',
            backdropFilter: 'blur(8px)',
            borderRadius: '10px',
            padding: '8px 12px',
            border: '1px solid var(--color-border)',
            boxShadow: '0 4px 12px rgba(0,0,0,0.14)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            fontSize: '11px',
            fontWeight: 600,
            color: 'var(--color-text)',
          }}
        >
          {Object.entries(SLOT_STATUS_STYLE).map(([key, style]) => (
            <span key={key} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span
                style={{
                  width: '14px',
                  height: '8px',
                  borderRadius: '2px',
                  border: `2px solid ${style.stroke}`,
                  background: `${style.fill}4D`,
                  display: 'inline-block',
                }}
              />
              {style.label}
            </span>
          ))}
        </div>
      </div>

      <Modal
        isOpen={!!selectedSlot}
        onClose={() => setSelectedSlot(null)}
        title={selectedSlot ? `Slot ${selectedSlot.slotNumber}` : ''}
        subtitle={selectedSlot ? zones.find((z) => z.id === selectedSlot.zoneId)?.name || 'Campus parking' : ''}
        maxWidth="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setSelectedSlot(null)}>
              Close
            </Button>
            {selectedSlot &&
              ((selectedSlot.status || '').toLowerCase() === 'available' ? (
                <Button
                  variant="primary"
                  icon="ticket"
                  onClick={() => navigate(`/reserve?zoneId=${selectedSlot.zoneId}&slotId=${selectedSlot.id}`)}
                >
                  Book this slot
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  icon="bell"
                  onClick={() => navigate(`/reserve?zoneId=${selectedSlot.zoneId}`)}
                >
                  Join the waitlist
                </Button>
              ))}
          </>
        }
      >
        {selectedSlot && (
          <div className="res-stack res-stack--sm">
            <div className="res-cluster res-cluster--between">
              <span className="res-text-muted">Status</span>
              <Badge status={selectedSlot.status} />
            </div>
            <div className="res-cluster res-cluster--between">
              <span className="res-text-muted">Vehicle type</span>
              <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>
                {selectedSlot.vehicleType === 'pwd' ? 'Car (PWD)' : selectedSlot.vehicleType}
              </span>
            </div>
            <div className="res-cluster res-cluster--between">
              <span className="res-text-muted">Campus zone</span>
              <span style={{ fontWeight: 600 }}>
                {zones.find((z) => z.id === selectedSlot.zoneId)?.name || '—'}
              </span>
            </div>
            <p className="res-text-sm res-text-muted" style={{ margin: 0 }}>
              {(selectedSlot.status || '').toLowerCase() === 'available'
                ? 'Availability is for right now. The booking page checks your exact date and time.'
                : 'This bay is not free right now. You can pre-book the next available slot from the booking page.'}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
};
