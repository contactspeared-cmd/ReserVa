import React from 'react';

const SEGMENTS = [
  { key: 'available', label: 'Available' },
  { key: 'reserved', label: 'Reserved' },
  { key: 'occupied', label: 'Occupied' },
  { key: 'maintenance', label: 'Maintenance' },
];

const SWATCH = {
  available: 'var(--color-status-available)',
  reserved: 'var(--color-primary)',
  occupied: 'var(--color-status-occupied)',
  maintenance: 'var(--color-status-maintenance)',
};

/** Stacked bar of slot states with a counted legend (text carries the numbers, colour only reinforces). */
export function OccupancyMeter({ stats, compact = false }) {
  const total = stats?.total || 0;
  const label = SEGMENTS.map((s) => `${stats?.[s.key] || 0} ${s.label.toLowerCase()}`).join(', ');
  return (
    <div className="res-stack res-stack--sm">
      <div className="res-meter" role="img" aria-label={`${total} slots: ${label}`}>
        {total > 0 &&
          SEGMENTS.map((s) => {
            const n = stats?.[s.key] || 0;
            return n ? <span key={s.key} className={`res-meter__seg--${s.key}`} style={{ width: `${(n / total) * 100}%` }} /> : null;
          })}
      </div>
      {!compact && (
        <div className="res-legend">
          {SEGMENTS.map((s) => (
            <span key={s.key} className="res-legend__item">
              <span className="res-legend__swatch" style={{ background: SWATCH[s.key] }} />
              <span className="res-nums">
                {stats?.[s.key] || 0} {s.label.toLowerCase()}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
