import React, { useEffect, useId, useRef, useState } from 'react';
import { Button } from '../common/Button';
import { Callout } from '../common/Callout';

/**
 * Camera QR scanner (rear camera on phones). Loads the scanning library only
 * when opened. Calls onScan(text) once per distinct code.
 */
export function QrScanner({ onScan, onClose }) {
  const regionId = `qr-${useId().replace(/:/g, '')}`;
  const scannerRef = useRef(null);
  const lastRef = useRef({ text: null, at: 0 });
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (cancelled) return;
        const scanner = new Html5Qrcode(regionId, { verbose: false });
        scannerRef.current = scanner;
        const starting = scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: (w, h) => ({ width: Math.min(w, h) * 0.7, height: Math.min(w, h) * 0.7 }) },
          (text) => {
            const now = Date.now();
            // Ignore the same code read repeatedly while it stays in view.
            if (text === lastRef.current.text && now - lastRef.current.at < 4000) return;
            lastRef.current = { text, at: now };
            onScanRef.current?.(text.trim());
          },
          () => {}
        );
        await starting;
        // Closed while the camera was still starting: turn it off again.
        if (cancelled) await scanner.stop().catch(() => {});
      } catch (err) {
        if (!cancelled) {
          setError(
            /permission|NotAllowed/i.test(String(err))
              ? 'Camera access was blocked. Allow the camera in your browser settings, or type the reference instead.'
              : 'No camera is available on this device. Type the reference or plate instead.'
          );
        }
      } finally {
        if (!cancelled) setStarting(false);
      }
    })();
    return () => {
      cancelled = true;
      const s = scannerRef.current;
      // stop() throws (not rejects) when the camera never started, e.g. blocked or missing.
      try {
        if (s?.isScanning) s.stop().then(() => s.clear()).catch(() => {});
      } catch {
        // Nothing to stop.
      }
    };
  }, [regionId]);

  return (
    <div className="res-stack res-stack--sm">
      {error ? (
        <Callout tone="warning" title="Camera unavailable">{error}</Callout>
      ) : (
        <div className="res-scanner">
          <div id={regionId} className="res-scanner__view" aria-label="Camera preview" />
          {starting && <p className="res-text-sm res-text-muted">Starting camera…</p>}
        </div>
      )}
      <Button variant="outline" onClick={onClose}>
        Close camera
      </Button>
    </div>
  );
}
