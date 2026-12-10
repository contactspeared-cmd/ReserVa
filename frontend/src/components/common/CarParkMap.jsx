import React, { useEffect, useRef, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { Badge } from './Badge';
import { Button } from './Button';
import { loadGoogleMaps } from '../../utils/googleMapsLoader';
import { campusKey, placeZoneSlots, placementBounds } from './parkingLayout';

/** Below this zoom the campus pins show; at or above it the bays take over. */
const BAY_ZOOM = 19;

export const SLOT_STATUS_STYLE = {
  available: { fill: '#16A34A', stroke: '#15803D', label: 'Available' },
  reserved: { fill: '#A6192E', stroke: '#7A1020', label: 'Reserved' },
  occupied: { fill: '#52525B', stroke: '#3F3F46', label: 'Occupied' },
  maintenance: { fill: '#F59E0B', stroke: '#B45309', label: 'Maintenance' },
};

export const CAMPUS_COORDINATES = {
  A: { lat: 6.912794, lng: 122.060675 },
  B: { lat: 6.912679, lng: 122.063213 },
};

/** Main vehicle entrances, surveyed at the gate. */
export const CAMPUS_GATES = {
  A: { lat: 6.912193523549156, lng: 122.06024666166098 },
  B: { lat: 6.913344247886586, lng: 122.06366297474064 },
};

/** Gate coordinates for a zone (or campus key). */
export function getCampusGate(zoneOrKey) {
  const key = typeof zoneOrKey === 'string' ? zoneOrKey : campusKey(zoneOrKey);
  return key ? CAMPUS_GATES[key] : null;
}

function isCampusBZone(zone) {
  return campusKey(zone) === 'B';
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

export function getDirectionsPoint(target) {
  if (!target) return CAMPUS_COORDINATES.A;
  if (typeof target.latitude === 'number' && typeof target.longitude === 'number') {
    return { lat: target.latitude, lng: target.longitude };
  }
  if (typeof target.lat === 'number' && typeof target.lng === 'number') {
    return { lat: target.lat, lng: target.lng };
  }
  if (target.zone) return getZoneCoordinates(target.zone);
  return getZoneCoordinates(target);
}

/**
 * Google Maps directions to a zone, a slot, or any { lat, lng }. When the
 * campus is known the driving route ends exactly at its gate: routing into the
 * lot is unreliable (one-ways, blocked lanes) and the gate is where cars enter.
 * The exact bay stays pinned inside the app (pass page and map outline).
 */
export function getGoogleMapsDirectionsUrl(target, zone = null) {
  const gate = getCampusGate(zone || target?.zone || target);
  const destination = gate || getDirectionsPoint(target);
  return `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}&travelmode=driving`;
}

/** Opens Google Maps with a pin on the exact bay (no route), for once you're inside. */
export function getGoogleMapsPinUrl(target) {
  const { lat, lng } = getDirectionsPoint(target);
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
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
  const [zoom, setZoomLevel] = useState(17);

  // Every zone's bays, placed on the traced lots (computed once per data change).
  const placementsByZone = useMemo(() => {
    const map = new Map();
    zones.forEach((zone) => {
      const zoneSlots = slots.filter((s) => s.zoneId === zone.id);
      map.set(zone.id, placeZoneSlots(zone, zoneSlots, getZoneCoordinates(zone)));
    });
    return map;
  }, [zones, slots]);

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
          map.addListener?.('zoom_changed', () => setZoomLevel(map.getZoom?.() ?? 17));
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
        visible: zoom < BAY_ZOOM,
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
        focusZone(zone);
        onSelectCampus?.(zone);
      });

      markersRef.current.push(marker);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zones, slots, activeCampusId, mapReady, onSelectCampus, zoom]);

  // Draw an outlined parking bay for every slot, on the lots traced from the
  // satellite imagery, coloured by status so the map matches the legend.
  useEffect(() => {
    const map = mapInstanceRef.current;
    const maps = mapsApiRef.current;
    if (!map || !maps || !mapReady) return;

    clearSlotOverlays();

    const placements = [...placementsByZone.values()].flat();

    placements.forEach(({ slot, path }) => {
      const statusKey = (slot.status || 'available').toLowerCase();
      const style = SLOT_STATUS_STYLE[statusKey] || { fill: '#71717A', stroke: '#52525B', label: 'Unknown' };

      const polygon = new maps.Polygon({
        paths: path,
        strokeColor: style.stroke,
        strokeOpacity: 1,
        strokeWeight: 2,
        fillColor: style.fill,
        fillOpacity: 0.45,
        map,
        clickable: true,
        zIndex: 5,
      });

      polygon.addListener('click', () => setSelectedSlot(slot));
      slotOverlaysRef.current.push(polygon);
    });
  }, [placementsByZone, mapReady]);

  /** Selects a campus and zooms the map so all of its bays fill the view. */
  function focusZone(zone) {
    setActiveCampusId(zone.id);
    const map = mapInstanceRef.current;
    if (!map) return;
    const bounds = placementBounds(placementsByZone.get(zone.id) || []);
    if (bounds && map.fitBounds) {
      map.fitBounds(bounds, 48);
      // Never stop short of the zoom where bays are big enough to tap.
      mapsApiRef.current?.event?.addListenerOnce?.(map, 'idle', () => {
        if ((map.getZoom?.() ?? BAY_ZOOM) < BAY_ZOOM) map.setZoom(BAY_ZOOM);
      });
    } else {
      map.panTo(getZoneCoordinates(zone));
      map.setZoom(BAY_ZOOM);
    }
  }
  const handleFocusCampus = focusZone;

  // Open on the first campus's bays rather than a zoomed-out overview.
  const initialFocusDone = useRef(false);
  useEffect(() => {
    if (!mapReady || initialFocusDone.current || zones.length === 0) return;
    const zone = zones.find((z) => z.id === activeCampusId) || zones[0];
    if (!(placementsByZone.get(zone.id) || []).length) return;
    initialFocusDone.current = true;
    // Fit once the map has laid itself out; fitting earlier is ignored.
    const event = mapsApiRef.current?.event;
    if (event?.addListenerOnce) {
      event.addListenerOnce(mapInstanceRef.current, 'idle', () => focusZone(zone));
    } else {
      focusZone(zone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, placementsByZone]);

  const activeZone = zones.find((z) => z.id === activeCampusId);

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
          {activeZone && (
            <Button variant="outline" size="sm" icon="info" onClick={() => navigate(`/zones/${activeZone.id}`)}>
              Zone details
            </Button>
          )}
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
            {selectedSlot && (
              <a
                className="res-btn res-btn--outline res-btn--md res-btn--pill"
                href={getGoogleMapsDirectionsUrl(selectedSlot, zones.find((z) => z.id === selectedSlot.zoneId))}
                target="_blank"
                rel="noopener noreferrer"
                title={`Directions to bay ${selectedSlot.slotNumber}`}
              >
                Directions
              </a>
            )}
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
