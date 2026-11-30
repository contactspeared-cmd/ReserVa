import React from 'react';

export interface OccupancyDataPoint {
  label: string; // e.g. "6 AM", "8 AM", "12 PM"
  occupied: number;
  total: number;
}

export interface OccupancyChartProps {
  data?: OccupancyDataPoint[];
  title?: string;
  subtitle?: string;
  className?: string;
}

export const OccupancyChart: React.FC<OccupancyChartProps> = ({
  data = [
    { label: '6 AM', occupied: 18, total: 100 },
    { label: '8 AM', occupied: 65, total: 100 },
    { label: '10 AM', occupied: 92, total: 100 },
    { label: '12 PM', occupied: 96, total: 100 },
    { label: '2 PM', occupied: 84, total: 100 },
    { label: '4 PM', occupied: 72, total: 100 },
    { label: '6 PM', occupied: 45, total: 100 },
    { label: '8 PM', occupied: 20, total: 100 },
  ],
  title = 'Today\'s Hourly Occupancy Trend',
  subtitle = 'Peak campus parking usage across Campus A & B',
  className = '',
}) => {
  return (
    <div className={`rounded-xl border border-zinc-200 bg-white p-5 shadow-xs ${className}`}>
      <div className="mb-4">
        <h3 className="text-sm font-bold text-zinc-900">{title}</h3>
        {subtitle && <p className="text-xs text-zinc-500 mt-0.5">{subtitle}</p>}
      </div>
      <div className="flex h-36 items-end gap-2 sm:gap-4 pt-4 border-b border-zinc-100">
        {data.map((item, idx) => {
          const pct = Math.min(100, Math.round((item.occupied / item.total) * 100));
          const isHigh = pct >= 80;
          return (
            <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
              <div className="text-[10px] font-bold text-zinc-600 opacity-0 group-hover:opacity-100 transition">
                {pct}%
              </div>
              <div className="w-full bg-zinc-100 rounded-t-md h-full flex items-end overflow-hidden max-w-[36px]">
                <div
                  className={`w-full rounded-t-md transition-all duration-500 ${
                    isHigh ? 'bg-[#A6192E]' : 'bg-[#7A1020]/75'
                  }`}
                  style={{ height: `${pct}%` }}
                />
              </div>
              <span className="text-[10px] font-medium text-zinc-500 mt-1 whitespace-nowrap">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-zinc-500">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#A6192E]" />
          <span>Peak hours (&gt;80%)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#7A1020]/75" />
          <span>Standard occupancy</span>
        </div>
      </div>
    </div>
  );
};
