import React from 'react';

export interface DonutSegment {
  label: string;
  count: number;
  color: string;
}

export interface DonutChartProps {
  segments: DonutSegment[];
  totalLabel?: string;
  size?: number;
}

export const OccupancyDonutChart: React.FC<DonutChartProps> = ({
  segments,
  totalLabel = 'Total Slots',
  size = 200,
}) => {
  const total = segments.reduce((sum, s) => sum + s.count, 0);
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulatedPercent = 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--color-border)"
            strokeWidth={strokeWidth}
          />
          {total > 0 &&
            segments.map((seg, i) => {
              const strokeDasharray = `${(seg.count / total) * circumference} ${circumference}`;
              const strokeDashoffset = -accumulatedPercent * circumference;
              accumulatedPercent += seg.count / total;

              return (
                <circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dasharray 0.5s ease' }}
                />
              );
            })}
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
          }}
        >
          <span style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', lineHeight: 1 }}>
            {total}
          </span>
          <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'uppercase', marginTop: '4px' }}>
            {totalLabel}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px' }}>
        {segments.map((seg, idx) => (
          <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: seg.color }} />
            <span style={{ color: 'var(--color-text-muted)' }}>{seg.label}:</span>
            <strong style={{ color: 'var(--color-text)' }}>{seg.count}</strong>
          </div>
        ))}
      </div>
    </div>
  );
};

export interface BarDataPoint {
  label: string;
  value: number;
}

export interface BarChartProps {
  data: BarDataPoint[];
  height?: number;
  color?: string;
  maxVal?: number;
}

export const UsageBarChart: React.FC<BarChartProps> = ({
  data,
  height = 180,
  color = '#A6192E',
  maxVal,
}) => {
  const highest = maxVal || Math.max(...data.map((d) => d.value), 1);

  return (
    <div style={{ width: '100%', height, display: 'flex', alignItems: 'flex-end', gap: '10px', paddingTop: '24px' }}>
      {data.map((item, idx) => {
        const heightPct = Math.max(8, (item.value / highest) * 100);
        return (
          <div
            key={idx}
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              height: '100%',
              justifyContent: 'flex-end',
              gap: '6px',
            }}
          >
            <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-muted)' }}>
              {item.value}
            </span>
            <div
              style={{
                width: '100%',
                maxWidth: '42px',
                height: `${heightPct}%`,
                backgroundColor: color,
                borderRadius: '6px 6px 0 0',
                transition: 'height 0.4s ease',
              }}
            />
            <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
};
