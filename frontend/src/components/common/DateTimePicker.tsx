import React, { useId } from 'react';
import { Icon } from './Icon';

export interface DateTimePickerProps {
  label?: string;
  selectedDate: string;
  startTime: string;
  durationHours: number;
  onDateChange: (date: string) => void;
  onStartTimeChange: (time: string) => void;
  onDurationChange: (hours: number) => void;
  maxDaysAhead?: number;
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
  const baseId = useId();
  const dateId = `${baseId}-date`;
  const startTimeId = `${baseId}-start-time`;
  const durationId = `${baseId}-duration`;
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

  const timeSlots: string[] = [];
  const [openH, openM] = operatingHours.open.split(':').map(Number);
  const [closeH, closeM] = operatingHours.close.split(':').map(Number);
  const startMin = openH * 60 + openM;
  const endMin = closeH * 60 + closeM - durationHours * 60;

  for (let m = startMin; m <= endMin; m += 15) {
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    timeSlots.push(`${hh}:${mm}`);
  }

  const formatTimeLabel = (timeStr: string) => {
    const [h, m] = timeStr.split(':').map(Number);
    const period = h >= 12 ? 'PM' : 'AM';
    const displayH = h % 12 === 0 ? 12 : h % 12;
    return `${displayH}:${String(m).padStart(2, '0')} ${period}`;
  };

  return (
    <div style={{ width: '100%', textAlign: 'left' }}>
      {label && (
        <span style={{ display: 'block', fontSize: '12px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-text)', marginBottom: '8px' }}>
          {label}
        </span>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
        <div className="res-form-group" style={{ margin: 0 }}>
          <label htmlFor={dateId} className="res-label" style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Date</label>
          <div style={{ position: 'relative' }}>
            <select
              id={dateId}
              value={selectedDate}
              onChange={(e) => onDateChange(e.target.value)}
              className="res-select-field"
            >
              {dateOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="res-form-group" style={{ margin: 0 }}>
          <label htmlFor={startTimeId} className="res-label" style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Start Time</label>
          <div style={{ position: 'relative' }}>
            <select
              id={startTimeId}
              value={startTime}
              onChange={(e) => onStartTimeChange(e.target.value)}
              className="res-select-field"
            >
              {timeSlots.map((ts) => (
                <option key={ts} value={ts}>
                  {formatTimeLabel(ts)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="res-form-group" style={{ margin: 0 }}>
          <label htmlFor={durationId} className="res-label" style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Duration</label>
          <div style={{ position: 'relative' }}>
            <select
              id={durationId}
              value={durationHours}
              onChange={(e) => onDurationChange(Number(e.target.value))}
              className="res-select-field"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((hrs) => (
                <option key={hrs} value={hrs}>
                  {hrs} {hrs === 1 ? 'hour' : 'hours'}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && (
        <p className="res-error-text" style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Icon name="warning" size={12} />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};
