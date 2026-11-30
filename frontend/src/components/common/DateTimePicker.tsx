import React from 'react';
import { Icon } from './Icon';

export interface DateTimePickerProps {
  label?: string;
  selectedDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationHours: number; // 1 to 8
  onDateChange: (date: string) => void;
  onStartTimeChange: (time: string) => void;
  onDurationChange: (hours: number) => void;
  maxDaysAhead?: number; // default 3
  operatingHours?: { open: string; close: string };
  error?: string;
}

export const DateTimePicker: React.FC<DateTimePickerProps> = ({
  label,
  selectedDate,
  startTime,
  durationHours,
  onDateChange,
  onStartTimeChange,
  onDurationChange,
  maxDaysAhead = 3,
  operatingHours = { open: '05:30', close: '21:00' },
  error,
}) => {
  // Generate selectable dates (Today up to maxDaysAhead)
  const dateOptions = Array.from({ length: maxDaysAhead + 1 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const isoDate = d.toISOString().split('T')[0];
    const labelText =
      i === 0
        ? 'Today'
        : i === 1
        ? 'Tomorrow'
        : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    return { value: isoDate, label: `${labelText} (${isoDate})` };
  });

  // Generate 15-minute intervals within operating hours
  const timeSlots: string[] = [];
  const [openH, openM] = operatingHours.open.split(':').map(Number);
  const [closeH, closeM] = operatingHours.close.split(':').map(Number);
  const startMin = openH * 60 + openM;
  const endMin = closeH * 60 + closeM - durationHours * 60; // Must be able to complete duration before closing

  for (let m = startMin; m <= endMin; m += 15) {
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    timeSlots.push(`${hh}:${mm}`);
  }

  // Format time display (12-hour AM/PM)
  const formatTimeLabel = (timeStr: string) => {
    const [h, m] = timeStr.split(':').map(Number);
    const period = h >= 12 ? 'PM' : 'AM';
    const displayH = h % 12 === 0 ? 12 : h % 12;
    return `${displayH}:${String(m).padStart(2, '0')} ${period}`;
  };

  return (
    <div className="w-full space-y-3 text-left">
      {label && (
        <span className="block text-xs font-semibold uppercase tracking-wider text-zinc-700">
          {label}
        </span>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {/* Date Selector */}
        <div>
          <label className="mb-1 block text-xs text-zinc-500 font-medium">Date</label>
          <div className="relative">
            <select
              value={selectedDate}
              onChange={(e) => onDateChange(e.target.value)}
              className="min-h-11 w-full appearance-none rounded-lg border border-zinc-200 bg-white px-3 pr-8 text-sm text-zinc-900 focus:border-[#A6192E] focus:outline-none focus:ring-1 focus:ring-[#A6192E]"
            >
              {dateOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute right-2.5 top-3 text-zinc-400">
              <Icon name="calendar" className="h-4 w-4" />
            </div>
          </div>
        </div>

        {/* Start Time Selector */}
        <div>
          <label className="mb-1 block text-xs text-zinc-500 font-medium">Start Time</label>
          <div className="relative">
            <select
              value={startTime}
              onChange={(e) => onStartTimeChange(e.target.value)}
              className="min-h-11 w-full appearance-none rounded-lg border border-zinc-200 bg-white px-3 pr-8 text-sm text-zinc-900 focus:border-[#A6192E] focus:outline-none focus:ring-1 focus:ring-[#A6192E]"
            >
              {timeSlots.map((ts) => (
                <option key={ts} value={ts}>
                  {formatTimeLabel(ts)}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute right-2.5 top-3 text-zinc-400">
              <Icon name="clock" className="h-4 w-4" />
            </div>
          </div>
        </div>

        {/* Duration Selector (1 - 8 hrs) */}
        <div>
          <label className="mb-1 block text-xs text-zinc-500 font-medium">Duration</label>
          <div className="relative">
            <select
              value={durationHours}
              onChange={(e) => onDurationChange(Number(e.target.value))}
              className="min-h-11 w-full appearance-none rounded-lg border border-zinc-200 bg-white px-3 pr-8 text-sm text-zinc-900 focus:border-[#A6192E] focus:outline-none focus:ring-1 focus:ring-[#A6192E]"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((hrs) => (
                <option key={hrs} value={hrs}>
                  {hrs} {hrs === 1 ? 'hour' : 'hours'}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute right-2.5 top-3 text-zinc-400">
              <Icon name="chevronDown" className="h-4 w-4" />
            </div>
          </div>
        </div>
      </div>

      {error && (
        <p className="mt-1 text-xs text-[#7A1020] flex items-center gap-1">
          <Icon name="warning" className="h-3 w-3" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};
