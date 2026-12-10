import React, { useMemo } from 'react';
import QRCode from 'qrcode';

/**
 * A real, scannable QR code rendered as crisp SVG (no canvas, prints well).
 * Staff scan it at the gate; it encodes the reservation reference code.
 */
export const QRCodeSvg = ({ value, size = 160, className = '', label, margin = 2 }) => {
  const { path, count } = useMemo(() => {
    const qr = QRCode.create(String(value || 'RESERVA'), { errorCorrectionLevel: 'M' });
    const n = qr.modules.size;
    let d = '';
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        if (qr.modules.get(r, c)) d += `M${c + margin} ${r + margin}h1v1h-1z`;
      }
    }
    return { path: d, count: n + margin * 2 };
  }, [value, margin]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${count} ${count}`}
      role="img"
      aria-label={label || `QR code for ${value}`}
      className={className}
      shapeRendering="crispEdges"
      style={{ display: 'block', background: '#FFFFFF' }}
    >
      <rect width={count} height={count} fill="#FFFFFF" />
      <path d={path} fill="#111111" />
    </svg>
  );
};
