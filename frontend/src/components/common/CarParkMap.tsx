import React, { useEffect, useRef, useState, useMemo } from 'react';
import L from 'leaflet';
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

type BaseMapType = 'satellite' | 'streets' | 'carto';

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
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const slotsLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const facilityLayerGroupRef = useRef<L.LayerGroup | null>(null);

  const [activeCampusId, setActiveCampusId] = useState<number>(() => {
    return zones.length > 0 ? zones[0].id : 1;
  });

  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [baseMap, setBaseMap] = useState<BaseMapType>('satellite');
  const [tiltAngle, setTiltAngle] = useState<number>(46);
  const [rotationAngle, setRotationAngle] = useState<number>(-8);
  const [zoomFactor, setZoomFactor] = useState<number>(1);
  const [hoveredSlot, setHoveredSlot] = useState<Slot | null>(null);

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
  const occupancyPct = totalCount > 0 ? Math.round(((totalCount - availableCount) / totalCount) * 100) : 0;

  const baseLat = activeZone?.latitude || (activeCampusId === 2 ? 6.9139 : 6.9135);
  const baseLng = activeZone?.longitude || (activeCampusId === 2 ? 122.0626 : 122.0608);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [baseLat, baseLng],
        zoom: 19,
        maxZoom: 21,
        minZoom: 16,
        zoomControl: true,
        attributionControl: true,
      });

      const slotsGroup = L.layerGroup().addTo(map);
      const facilityGroup = L.layerGroup().addTo(map);

      slotsLayerGroupRef.current = slotsGroup;
      facilityLayerGroupRef.current = facilityGroup;
      mapInstanceRef.current = map;
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        slotsLayerGroupRef.current = null;
        facilityLayerGroupRef.current = null;
        tileLayerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    let url = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
    let attribution = '&copy; Esri &mdash; High-Resolution Satellite';

    if (baseMap === 'streets') {
      url = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
      attribution = '&copy; OpenStreetMap contributors';
    } else if (baseMap === 'carto') {
      url = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
      attribution = '&copy; OpenStreetMap &copy; CARTO';
    }

    const newLayer = L.tileLayer(url, {
      maxZoom: 21,
      maxNativeZoom: baseMap === 'satellite' ? 19 : 19,
      attribution,
    }).addTo(map);

    tileLayerRef.current = newLayer;
  }, [baseMap]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.flyTo([baseLat, baseLng], 19, {
      duration: 1.2,
      easeLinearity: 0.25,
    });
  }, [baseLat, baseLng]);

  useEffect(() => {
    const slotsGroup = slotsLayerGroupRef.current;
    const facilityGroup = facilityLayerGroupRef.current;
    if (!slotsGroup || !facilityGroup) return;

    slotsGroup.clearLayers();
    facilityGroup.clearLayers();

    const isZoneA = activeCampusId === 1 || (activeZone && activeZone.name.includes('A'));

    const stallWidth = 0.000032;
    const stallHeight = 0.000055;
    const aisleWidth = 0.000065;
    const colSpacing = 0.000045;

    const totalGridRows = isZoneA ? 10 : 10;
    const totalGridCols = isZoneA ? 18 : 10;

    const totalLotHeight = (totalGridRows - 1) * stallHeight + Math.floor((totalGridRows - 1) / 2) * aisleWidth;
    const totalLotWidth = (totalGridCols - 1) * stallWidth + Math.floor((totalGridCols - 1) / 6) * colSpacing;

    const startLat = baseLat + totalLotHeight * 0.45;
    const startLng = baseLng - totalLotWidth * 0.50;

    const pNorthWest: [number, number] = [startLat + 0.00008, startLng - 0.00006];
    const pNorthEast: [number, number] = [startLat + 0.00008, startLng + totalLotWidth + 0.00006];
    const pSouthEast: [number, number] = [startLat - totalLotHeight - 0.00008, startLng + totalLotWidth + 0.00006];
    const pSouthWest: [number, number] = [startLat - totalLotHeight - 0.00008, startLng - 0.00006];

    const perimeterPolygon = L.polygon([pNorthWest, pNorthEast, pSouthEast, pSouthWest], {
      color: '#A6192E',
      weight: 2,
      dashArray: '6, 6',
      fillColor: '#18181B',
      fillOpacity: 0.25,
    });
    perimeterPolygon.bindTooltip(
      `<b>${activeZone?.name || 'Campus Parking Ground'}</b><br/>Official WMSU Designated Parking Ground`,
      { sticky: true }
    );
    facilityGroup.addLayer(perimeterPolygon);

    const gateEntryIcon = L.divIcon({
      html: `
        <div style="background: #15803D; color: #fff; padding: 4px 8px; border-radius: 6px; font-weight: 800; font-size: 10px; display: flex; align-items: center; gap: 4px; box-shadow: 0 4px 10px rgba(0,0,0,0.5); border: 1.5px solid #fff; white-space: nowrap;">
          <span>🚪</span> Gate 1 Entry
        </div>
      `,
      className: 'res-gate-marker',
      iconSize: [110, 26],
      iconAnchor: [55, 13],
    });
    const gateEntryMarker = L.marker([startLat + 0.00010, startLng + 0.00004], { icon: gateEntryIcon });
    gateEntryMarker.bindPopup('<b>Gate 1 — Entry Point</b><br/>Campus Security Barrier & ID Scanner');
    facilityGroup.addLayer(gateEntryMarker);

    const gateExitIcon = L.divIcon({
      html: `
        <div style="background: #A6192E; color: #fff; padding: 4px 8px; border-radius: 6px; font-weight: 800; font-size: 10px; display: flex; align-items: center; gap: 4px; box-shadow: 0 4px 10px rgba(0,0,0,0.5); border: 1.5px solid #fff; white-space: nowrap;">
          <span>⛔</span> Gate 2 Exit
        </div>
      `,
      className: 'res-gate-marker',
      iconSize: [100, 26],
      iconAnchor: [50, 13],
    });
    const gateExitMarker = L.marker([startLat + 0.00010, startLng + totalLotWidth - 0.00004], { icon: gateExitIcon });
    gateExitMarker.bindPopup('<b>Gate 2 — Campus Exit</b><br/>One-way outbound lane to public road');
    facilityGroup.addLayer(gateExitMarker);

    const createLandmarkPin = (lat: number, lng: number, label: string) => {
      const pinIcon = L.divIcon({
        html: `
          <div style="background: rgba(255,255,255,0.92); border: 1px solid #D4D4D8; color: #18181B; font-weight: 700; font-size: 9.5px; padding: 2px 6px; border-radius: 4px; box-shadow: 0 2px 6px rgba(0,0,0,0.25); white-space: nowrap; pointer-events: none;">
            ${label}
          </div>
        `,
        className: 'res-landmark-marker',
        iconSize: [110, 20],
        iconAnchor: [55, 10],
      });
      return L.marker([lat, lng], { icon: pinIcon, interactive: false });
    };

    if (isZoneA) {
      facilityGroup.addLayer(createLandmarkPin(startLat - totalLotHeight * 0.95, startLng + totalLotWidth * 0.90, '🏛️ WMSU Museum'));
      facilityGroup.addLayer(createLandmarkPin(startLat - totalLotHeight * 0.50, startLng + totalLotWidth + 0.00018, '🎓 College of Education'));
      facilityGroup.addLayer(createLandmarkPin(startLat + 0.00022, startLng - 0.00010, '⚖️ College of Law'));
      facilityGroup.addLayer(createLandmarkPin(startLat - totalLotHeight * 0.50, startLng - 0.00018, '🅿️ University Parking Lot'));
      facilityGroup.addLayer(createLandmarkPin(startLat - totalLotHeight - 0.00018, startLng + totalLotWidth * 0.60, '🛣️ Normal Road'));
    } else {
      facilityGroup.addLayer(createLandmarkPin(startLat - totalLotHeight * 0.50, startLng - 0.00022, '🔬 College of Science & Math'));
      facilityGroup.addLayer(createLandmarkPin(startLat + 0.00022, startLng + totalLotWidth * 0.35, '🏫 Integrated Laboratory School'));
      facilityGroup.addLayer(createLandmarkPin(startLat - totalLotHeight - 0.00016, startLng + totalLotWidth * 0.25, '🕌 College of Asian Islamic Studies'));
      facilityGroup.addLayer(createLandmarkPin(startLat - totalLotHeight * 0.40, startLng + totalLotWidth + 0.00018, '🏢 MSA-WMSU'));
      facilityGroup.addLayer(createLandmarkPin(startLat + 0.00025, startLng + totalLotWidth * 0.85, '🛣️ San Jose Road'));
    }

    for (let r = 2; r <= totalGridRows; r += 2) {
      const aisleLat = startLat - ((r - 1) * stallHeight + Math.floor((r - 1) / 2) * aisleWidth - aisleWidth * 0.5);
      const aisleLine = L.polyline(
        [
          [aisleLat, startLng],
          [aisleLat, startLng + totalLotWidth],
        ],
        {
          color: '#E4E4E7',
          weight: 1.5,
          dashArray: '4, 8',
          opacity: 0.6,
        }
      );
      facilityGroup.addLayer(aisleLine);
    }

    zoneSlots.forEach((slot) => {
      const row = slot.layoutRow || 1;
      const col = slot.layoutCol || 1;

      const rowOffset = (row - 1) * stallHeight + Math.floor((row - 1) / 2) * aisleWidth;
      const colOffset = (col - 1) * stallWidth + Math.floor((col - 1) / 6) * colSpacing;

      const centerLat = startLat - rowOffset;
      const centerLng = startLng + colOffset;

      const halfH = stallHeight * 0.44;
      const halfW = stallWidth * 0.44;

      const nw: [number, number] = [centerLat + halfH, centerLng - halfW];
      const ne: [number, number] = [centerLat + halfH, centerLng + halfW];
      const se: [number, number] = [centerLat - halfH, centerLng + halfW];
      const sw: [number, number] = [centerLat - halfH, centerLng - halfW];

      const matchesFilter = isSlotMatchingFilter(slot);
      const isSelected = selectedSlot?.id === slot.id;

      let strokeColor = '#2E7D32';
      let fillColor = '#2E7D32';
      let statusLabel = 'Available';

      if (slot.status === 'reserved') {
        strokeColor = '#A6192E';
        fillColor = '#A6192E';
        statusLabel = 'Reserved';
      } else if (slot.status === 'occupied') {
        strokeColor = '#52525B';
        fillColor = '#52525B';
        statusLabel = 'Occupied';
      } else if (slot.status === 'maintenance') {
        strokeColor = '#F2A900';
        fillColor = '#F2A900';
        statusLabel = 'Maintenance';
      }

      if (isSelected) {
        strokeColor = '#EAB308';
      }

      const stallPolygon = L.polygon([nw, ne, se, sw], {
        color: isSelected ? '#EAB308' : strokeColor,
        weight: isSelected ? 3 : 1.5,
        fillColor,
        fillOpacity: matchesFilter ? (isSelected ? 0.75 : 0.45) : 0.1,
        opacity: matchesFilter ? 1 : 0.2,
      });

      stallPolygon.on('click', () => {
        onSelectSlot(slot);
      });

      stallPolygon.on('mouseover', () => {
        setHoveredSlot(slot);
      });

      stallPolygon.on('mouseout', () => {
        setHoveredSlot(null);
      });

      stallPolygon.bindTooltip(
        `
        <div style="font-family: inherit; font-size: 11px; padding: 2px;">
          <strong style="color: ${strokeColor}; font-size: 13px;">Slot ${slot.slotNumber}</strong><br/>
          <span>Type: <b>${slot.vehicleType.toUpperCase()}</b></span><br/>
          <span>Status: <b>${statusLabel}</b></span><br/>
          <span style="color: #6B7280; font-size: 10px;">Click to view / reserve</span>
        </div>
        `,
        { direction: 'top', offset: [0, -6], sticky: true }
      );

      slotsGroup.addLayer(stallPolygon);

      const typeSymbol = slot.vehicleType === 'pwd' ? '♿' : slot.vehicleType === 'motorcycle' ? '🏍️' : '🚗';

      const labelHtml = `
        <div class="res-map-slot-label ${isSelected ? 'res-map-slot-label--selected' : ''}" style="
          background: ${matchesFilter ? (isSelected ? '#EAB308' : strokeColor) : '#71717A'};
          color: #ffffff;
          font-weight: 800;
          font-size: 9px;
          border-radius: 4px;
          padding: 1px 3px;
          text-align: center;
          white-space: nowrap;
          box-shadow: ${isSelected ? '0 0 10px #EAB308' : '0 1px 4px rgba(0,0,0,0.6)'};
          border: 1px solid rgba(255,255,255,0.8);
          opacity: ${matchesFilter ? 1 : 0.25};
          cursor: pointer;
          pointer-events: auto;
          transform: translate(-50%, -50%);
          line-height: 1.1;
        ">
          <div>${slot.slotNumber.split('-')[1] || slot.slotNumber}</div>
          <div style="font-size: 7px; opacity: 0.9;">${typeSymbol}</div>
        </div>
      `;

      const labelIcon = L.divIcon({
        html: labelHtml,
        className: 'res-slot-div-icon',
        iconSize: [26, 18],
        iconAnchor: [13, 9],
      });

      const labelMarker = L.marker([centerLat, centerLng], { icon: labelIcon });
      labelMarker.on('click', () => {
        onSelectSlot(slot);
      });
      labelMarker.on('mouseover', () => {
        setHoveredSlot(slot);
      });
      labelMarker.on('mouseout', () => {
        setHoveredSlot(null);
      });

      slotsGroup.addLayer(labelMarker);
    });
  }, [activeZone, zoneSlots, selectedSlot, filterVehicleType, filterStatus, searchQuery, activeCampusId]);

  const handleResetCamera = () => {
    setTiltAngle(46);
    setRotationAngle(-8);
    setZoomFactor(1);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([baseLat, baseLng], 19);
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
          <span style={{ fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-text-muted)', letterSpacing: '0.05em' }}>
            Campus Grounds:
          </span>
          {zones.map((zone) => {
            const isActive = zone.id === activeCampusId;
            return (
              <button
                key={zone.id}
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
              <span>2D Top-Down</span>
            </button>
            <button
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
              <span>3D Isometric</span>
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
            <button
              onClick={() => setBaseMap('satellite')}
              style={{
                padding: '4px 8px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                border: 'none',
                background: baseMap === 'satellite' ? '#fff' : 'transparent',
                color: baseMap === 'satellite' ? 'var(--color-text)' : 'var(--color-text-muted)',
                boxShadow: baseMap === 'satellite' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
              }}
            >
              Satellite
            </button>
            <button
              onClick={() => setBaseMap('streets')}
              style={{
                padding: '4px 8px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                border: 'none',
                background: baseMap === 'streets' ? '#fff' : 'transparent',
                color: baseMap === 'streets' ? 'var(--color-text)' : 'var(--color-text-muted)',
                boxShadow: baseMap === 'streets' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
              }}
            >
              Street Map
            </button>
            <button
              onClick={() => setBaseMap('carto')}
              style={{
                padding: '4px 8px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                border: 'none',
                background: baseMap === 'carto' ? '#fff' : 'transparent',
                color: baseMap === 'carto' ? 'var(--color-text)' : 'var(--color-text-muted)',
                boxShadow: baseMap === 'carto' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
              }}
            >
              Clean
            </button>
          </div>

          {viewMode === '3d' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <button
                onClick={() => setTiltAngle((prev) => Math.min(65, prev + 6))}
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
                onClick={() => setTiltAngle((prev) => Math.max(20, prev - 6))}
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
                ↺ 15°
              </button>
              <button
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
                ↻ 15°
              </button>
              <button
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
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
          gap: '8px',
          background: '#fff',
          padding: '10px 16px',
          borderRadius: 'var(--radius-card)',
          border: '1px solid var(--color-border)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: 'var(--color-text-muted)' }}>
            Total Facility Slots
          </span>
          <span style={{ fontSize: '16px', fontWeight: 800, color: 'var(--color-text)' }}>{totalCount}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: '#2E7D32' }}>
            ● Available Now
          </span>
          <span style={{ fontSize: '16px', fontWeight: 800, color: '#2E7D32' }}>{availableCount}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: 'var(--color-primary)' }}>
            ● Reserved
          </span>
          <span style={{ fontSize: '16px', fontWeight: 800, color: 'var(--color-primary)' }}>{reservedCount}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: '#52525B' }}>
            ● Occupied
          </span>
          <span style={{ fontSize: '16px', fontWeight: 800, color: '#52525B' }}>{occupiedCount}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: '#D97706' }}>
            ● Maintenance
          </span>
          <span style={{ fontSize: '16px', fontWeight: 800, color: '#D97706' }}>{maintenanceCount}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: 'var(--color-text-muted)' }}>
            Occupancy Rate
          </span>
          <span style={{ fontSize: '16px', fontWeight: 800, color: occupancyPct > 80 ? 'var(--color-primary)' : 'var(--color-text)' }}>
            {occupancyPct}%
          </span>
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
        <div
          ref={mapContainerRef}
          style={{
            width: '100%',
            height: '100%',
            transform:
              viewMode === '3d'
                ? `rotateX(${tiltAngle}deg) rotateZ(${rotationAngle}deg) scale(${zoomFactor})`
                : 'none',
            transformStyle: 'preserve-3d',
            transition: 'transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)',
            zIndex: 1,
          }}
        />

        <div
          style={{
            position: 'absolute',
            bottom: '16px',
            left: '16px',
            zIndex: 1000,
            background: 'rgba(255, 255, 255, 0.95)',
            backdropFilter: 'blur(8px)',
            borderRadius: '10px',
            padding: '8px 12px',
            border: '1px solid var(--color-border)',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            fontSize: '11px',
            color: 'var(--color-text)',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
            maxWidth: '300px',
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontWeight: 800, fontSize: '12px', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Icon name="map" size={13} />
            <span>{activeZone?.name || 'WMSU Parking Facility'}</span>
          </div>
          <div style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>
            {activeZone?.location || 'Zamboanga City, Philippines'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '2px', fontSize: '10px' }}>
            <span>🕒 {activeZone?.operatingHours || 'Mon-Sat 05:30 - 21:00'}</span>
            <span>🚗 {activeZone?.allowedVehicleType || 'mixed'}</span>
          </div>
        </div>

        {hoveredSlot && (
          <div
            style={{
              position: 'absolute',
              top: '16px',
              right: '16px',
              zIndex: 1000,
              background: 'rgba(255, 255, 255, 0.96)',
              backdropFilter: 'blur(8px)',
              borderRadius: '10px',
              padding: '10px 14px',
              border: '1.5px solid var(--color-primary)',
              boxShadow: '0 6px 16px rgba(0,0,0,0.2)',
              fontSize: '12px',
              color: 'var(--color-text)',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              minWidth: '180px',
              pointerEvents: 'none',
              animation: 'res-fade-in 0.15s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--color-border)', paddingBottom: '4px' }}>
              <span style={{ fontWeight: 800, fontSize: '14px', color: 'var(--color-primary)' }}>
                Slot {hoveredSlot.slotNumber}
              </span>
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  padding: '2px 6px',
                  borderRadius: '9999px',
                  background:
                    hoveredSlot.status === 'available'
                      ? '#DCFCE7'
                      : hoveredSlot.status === 'reserved'
                      ? 'var(--color-primary-tint)'
                      : hoveredSlot.status === 'occupied'
                      ? '#F4F4F5'
                      : '#FEF3C7',
                  color:
                    hoveredSlot.status === 'available'
                      ? '#166534'
                      : hoveredSlot.status === 'reserved'
                      ? 'var(--color-primary)'
                      : hoveredSlot.status === 'occupied'
                      ? '#27272A'
                      : '#B45309',
                }}
              >
                {hoveredSlot.status}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginTop: '2px' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Vehicle Type:</span>
              <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>
                {hoveredSlot.vehicleType === 'pwd' ? 'Car (PWD ♿)' : hoveredSlot.vehicleType}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Location:</span>
              <span style={{ fontWeight: 600 }}>Row {hoveredSlot.layoutRow}, Col {hoveredSlot.layoutCol}</span>
            </div>
            <div style={{ fontSize: '10px', color: 'var(--color-primary)', fontWeight: 700, marginTop: '2px', textAlign: 'center' }}>
              👉 Click slot to reserve
            </div>
          </div>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          background: '#fff',
          padding: '10px 16px',
          borderRadius: 'var(--radius-card)',
          border: '1px solid var(--color-border)',
          fontSize: '11px',
          color: 'var(--color-text-muted)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px' }}>
          <span style={{ fontWeight: 800, textTransform: 'uppercase', fontSize: '10px', letterSpacing: '0.05em' }}>
            Map Legend:
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: 12, height: 12, borderRadius: 3, background: '#2E7D32', display: 'inline-block' }} />
            <span style={{ color: 'var(--color-text)', fontWeight: 600 }}>Available (Green)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: 12, height: 12, borderRadius: 3, background: '#A6192E', display: 'inline-block' }} />
            <span style={{ color: 'var(--color-text)', fontWeight: 600 }}>Reserved (WMSU Crimson)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: 12, height: 12, borderRadius: 3, background: '#52525B', display: 'inline-block' }} />
            <span style={{ color: 'var(--color-text)', fontWeight: 600 }}>Occupied (Charcoal)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: 12, height: 12, borderRadius: 3, background: '#F2A900', display: 'inline-block' }} />
            <span style={{ color: 'var(--color-text)', fontWeight: 600 }}>Maintenance (Amber)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: 12, height: 12, borderRadius: 3, border: '2px solid #EAB308', background: 'transparent', display: 'inline-block' }} />
            <span style={{ color: 'var(--color-text)', fontWeight: 600 }}>Selected Stall</span>
          </div>
        </div>
        <div style={{ fontSize: '10px' }}>
          Tip: Click any stall or label on the map to inspect availability and begin reservation.
        </div>
      </div>
    </div>
  );
};
