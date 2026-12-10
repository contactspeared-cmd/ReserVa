import { useEffect, useState } from 'react';

const MESSAGES = {
  unsupported: 'This device can’t share its location. Ask the guard to check you in.',
  insecure: 'Location only works on a secure (https) connection. Ask the guard to check you in.',
  denied: 'Location is blocked for this site. Allow it in your browser settings, or ask the guard to check you in.',
  unavailable: 'We can’t find your location right now. Step into the open, or ask the guard to check you in.',
};

/**
 * Follows the phone while `active`, and stops as soon as it isn't (battery, privacy).
 * Returns { position: { lat, lng, accuracy } | null, error }.
 */
export function useLiveLocation(active) {
  const [position, setPosition] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!active) return undefined;
    setPosition(null);
    setError(null);
    if (window.isSecureContext === false) {
      setError(MESSAGES.insecure);
      return undefined;
    }
    if (!navigator.geolocation) {
      setError(MESSAGES.unsupported);
      return undefined;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setError(null);
        setPosition({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy });
      },
      (e) => setError(e.code === 1 ? MESSAGES.denied : MESSAGES.unavailable),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [active]);

  return { position, error };
}
