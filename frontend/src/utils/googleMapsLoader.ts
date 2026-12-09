let loadPromise: Promise<typeof google.maps> | null = null;

declare global {
  interface Window {
    __initGoogleMaps?: () => void;
  }
}

/**
 * Lazily loads the Google Maps JavaScript API once per session and resolves
 * with the `google.maps` namespace.
 */
export function loadGoogleMaps(): Promise<typeof google.maps> {
  if (typeof window !== 'undefined' && window.google?.maps) {
    return Promise.resolve(window.google.maps);
  }

  if (loadPromise) {
    return loadPromise;
  }

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return Promise.reject(
      new Error('Missing VITE_GOOGLE_MAPS_API_KEY environment variable.')
    );
  }

  loadPromise = new Promise<typeof google.maps>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-google-maps-loader="true"]'
    );

    if (existingScript) {
      existingScript.addEventListener('load', () => {
        if (window.google?.maps) {
          resolve(window.google.maps);
        } else {
          loadPromise = null;
          reject(new Error('Google Maps script loaded without google.maps.'));
        }
      });
      existingScript.addEventListener('error', () => {
        loadPromise = null;
        reject(new Error('Failed to load Google Maps JavaScript API.'));
      });
      return;
    }

    window.__initGoogleMaps = () => {
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        loadPromise = null;
        reject(new Error('Google Maps callback fired without google.maps.'));
      }
      delete window.__initGoogleMaps;
    };

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey
    )}&v=weekly&callback=__initGoogleMaps`;
    script.async = true;
    script.defer = true;
    script.dataset.googleMapsLoader = 'true';
    script.onerror = () => {
      loadPromise = null;
      delete window.__initGoogleMaps;
      reject(new Error('Failed to load Google Maps JavaScript API.'));
    };

    document.head.appendChild(script);
  });

  return loadPromise;
}
