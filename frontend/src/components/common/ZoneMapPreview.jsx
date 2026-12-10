import React, { useEffect, useRef, useState } from 'react';
import { loadGoogleMaps } from '../../utils/googleMapsLoader';

/**
 * Small, non-intrusive Google Maps preview centred on a zone.
 * Falls back to a message when the Maps API key is missing.
 */
export const ZoneMapPreview = ({ latitude, longitude, title = 'Parking zone', height = 180 }) => {
  const containerRef = useRef(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (typeof latitude !== 'number' || typeof longitude !== 'number') return undefined;

    let cancelled = false;
    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !containerRef.current) return;
        const position = { lat: latitude, lng: longitude };
        const map = new maps.Map(containerRef.current, {
          center: position,
          zoom: 18,
          mapTypeId: 'hybrid',
          disableDefaultUI: true,
          clickableIcons: false,
          gestureHandling: 'cooperative',
        });
        new maps.Marker({ position, map, title });
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load the map.');
      });

    return () => {
      cancelled = true;
    };
  }, [latitude, longitude, title]);

  if (error) {
    return (
      <div
        className="res-map-preview res-map-preview--error"
        style={{ height }}
        role="img"
        aria-label={`Map unavailable for ${title}`}
      >
        {error}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="res-map-preview"
      style={{ height }}
      aria-label={`Map of ${title}`}
    />
  );
};
