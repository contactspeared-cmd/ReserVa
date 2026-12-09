import React, { useMemo } from 'react';

export interface QRCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
  label?: string;
}

const GRID_SIZE = 21;

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function isFinderModule(r: number, c: number, originR: number, originC: number): boolean | null {
  const dr = r - originR;
  const dc = c - originC;
  if (dr < -1 || dr > 7 || dc < -1 || dc > 7) return null;
  if (dr === -1 || dr === 7 || dc === -1 || dc === 7) return false;
  if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
  if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
  return false;
}

function buildMatrix(value: string): boolean[][] {
  const matrix: boolean[][] = Array.from({ length: GRID_SIZE }, () =>
    Array<boolean>(GRID_SIZE).fill(false)
  );

  let state = hashString(value || 'RESERVA') || 1;
  const nextBit = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) & 1) === 1;
  };

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const f1 = isFinderModule(r, c, 0, 0);
      if (f1 !== null) {
        matrix[r][c] = f1;
        continue;
      }
      const f2 = isFinderModule(r, c, 0, GRID_SIZE - 7);
      if (f2 !== null) {
        matrix[r][c] = f2;
        continue;
      }
      const f3 = isFinderModule(r, c, GRID_SIZE - 7, 0);
      if (f3 !== null) {
        matrix[r][c] = f3;
        continue;
      }

      if (r === 6 || c === 6) {
        matrix[r][c] = (r + c) % 2 === 0;
        continue;
      }

      matrix[r][c] = nextBit();
    }
  }

  return matrix;
}

export const QRCodeSvg: React.FC<QRCodeSvgProps> = ({
  value,
  size = 160,
  className = '',
  label,
}) => {
  const matrix = useMemo(() => buildMatrix(value), [value]);
  const viewBoxSize = GRID_SIZE + 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      role="img"
      aria-label={label || `QR pass for ${value}`}
      className={className}
      shapeRendering="crispEdges"
      style={{
        display: 'block',
        backgroundColor: '#FFFFFF',
        borderRadius: 'var(--radius-input)',
        border: '1px solid var(--color-border)',
      }}
    >
      <rect width={viewBoxSize} height={viewBoxSize} fill="#FFFFFF" />
      {matrix.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect
              key={`${r}-${c}`}
              x={c + 1}
              y={r + 1}
              width={1}
              height={1}
              fill="#1A1A1A"
            />
          ) : null
        )
      )}
    </svg>
  );
};
