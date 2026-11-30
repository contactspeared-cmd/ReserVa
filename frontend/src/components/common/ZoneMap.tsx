import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

interface ZoneMapProps {
  latitude: number;
  longitude: number;
  zoneName: string;
  availableSlots: number;
  totalSlots: number;
  height?: number;
}

export const ZoneMap: React.FC<ZoneMapProps> = ({
  latitude,
  longitude,
  zoneName,
  availableSlots,
  totalSlots,
  height = 180,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [latitude, longitude],
        zoom: 16,
        zoomControl: false,
        attributionControl: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);

      const markerHtml = `
        <div style="background: #A6192E; color: #fff; border-radius: 50%; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 11px; border: 2px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.3);">
          P
        </div>
      `;

      const customIcon = L.divIcon({
        html: markerHtml,
        className: 'res-custom-map-pin',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([latitude, longitude], { icon: customIcon }).addTo(map);
      marker.bindPopup(`<b>${zoneName}</b><br/>${availableSlots} of ${totalSlots} slots free`);

      mapInstanceRef.current = map;
    } else {
      mapInstanceRef.current.setView([latitude, longitude], 16);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [latitude, longitude, zoneName, availableSlots, totalSlots]);

  return (
    <div
      ref={mapContainerRef}
      style={{
        height: `${height}px`,
        width: '100%',
        borderRadius: '12px',
        overflow: 'hidden',
        border: '1px solid var(--color-border)',
        marginTop: '16px',
        zIndex: 0,
      }}
    />
  );
};
