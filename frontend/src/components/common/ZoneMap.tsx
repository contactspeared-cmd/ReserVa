import React, { useEffect, useRef, useState } from 'react';
import { loadGoogleMaps } from '../../utils/googleMapsLoader';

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
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<google.maps.Marker | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    loadGoogleMaps()
      .then((maps) => {
        if (isCancelled || !mapContainerRef.current) return;

        const position = { lat: latitude, lng: longitude };

        if (!mapInstanceRef.current) {
          const map = new maps.Map(mapContainerRef.current, {
            center: position,
            zoom: 17,
            disableDefaultUI: true,
            gestureHandling: 'cooperative',
            mapTypeId: 'roadmap',
          });
          mapInstanceRef.current = map;
        } else {
          mapInstanceRef.current.setCenter(position);
        }

        if (markerRef.current) {
          markerRef.current.setMap(null);
        }

        const marker = new maps.Marker({
          position,
          map: mapInstanceRef.current,
          title: zoneName,
          label: {
            text: 'P',
            color: '#ffffff',
            fontWeight: '800',
            fontSize: '12px',
          },
          icon: {
            path: maps.SymbolPath.CIRCLE,
            scale: 14,
            fillColor: '#A6192E',
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 2,
          },
        });

        const infoWindow = new maps.InfoWindow({
          content: `
            <div style="font-family: inherit; font-size: 12px; color: #18181B; padding: 2px 4px;">
              <strong>${zoneName}</strong><br/>
              <span>${availableSlots} of ${totalSlots} slots free</span>
            </div>
          `,
        });

        marker.addListener('click', () => {
          if (mapInstanceRef.current) {
            infoWindow.open({ anchor: marker, map: mapInstanceRef.current });
          }
        });

        markerRef.current = marker;
        infoWindowRef.current = infoWindow;
      })
      .catch((err) => {
        if (!isCancelled) {
          setMapError(err instanceof Error ? err.message : 'Unable to load Google Maps');
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [latitude, longitude, zoneName, availableSlots, totalSlots]);

  useEffect(() => {
    return () => {
      if (infoWindowRef.current) {
        infoWindowRef.current.close();
        infoWindowRef.current = null;
      }
      if (markerRef.current) {
        markerRef.current.setMap(null);
        markerRef.current = null;
      }
      mapInstanceRef.current = null;
    };
  }, []);

  if (mapError) {
    return (
      <div
        style={{
          height: `${height}px`,
          width: '100%',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          marginTop: '16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#FAFAFA',
          color: 'var(--color-text-muted)',
          fontSize: '12px',
          padding: '12px',
          textAlign: 'center',
        }}
      >
        {mapError}
      </div>
    );
  }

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
