import React, { useEffect, useId } from 'react';
import { Icon } from './Icon';
import {
  DEFAULT_OPERATING_HOURS,
  formatTimeLabel,
  getStartTimeRange,
  minutesToTime,
  timeToMinutes,
} from '../../utils/operatingHours';

const MAX_DURATION_HOURS = 8;

const formatIsoDate = (d) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const DateTimePicker = ({
  label,
  selectedDate,
  startTime,
  durationHours,
  onDateChange,
  onStartTimeChange,
  onDurationChange,
  maxDaysAhead = 3,
  operatingHours = DEFAULT_OPERATING_HOURS,
  error,
}) => {
  const baseId = useId();
  const dateId = `${baseId}-date`;
  const startTimeId = `${baseId}-start-time`;
  const durationId = `${baseId}-duration`;

  const now = new Date();
  const todayIso = formatIsoDate(now);
  const maxDateIso = formatIsoDate(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + maxDaysAhead)
  );

  const { earliest, latest, closeMin, isToday } = getStartTimeRange({
    operatingHours,
    selectedDate,
    todayIso,
    durationHours,
    now,
  });

  // Duration is capped by whatever is left between the earliest usable start
  // and closing time, so a same-day booking can never exceed remaining hours.
  const maxDurationHours = Math.max(
    0,
    Math.min(MAX_DURATION_HOURS, Math.floor((closeMin - earliest) / 60))
  );
  const durationOptions = Array.from({ length: maxDurationHours }, (_, i) => i + 1);
  const noTimeRemaining = durationOptions.length === 0;

  // Keep duration within the remaining window when constraints tighten
  // (e.g. switching the date to today late in the day).
  useEffect(() => {
    if (maxDurationHours >= 1 && durationHours > maxDurationHours) {
      onDurationChange(maxDurationHours);
    }
  }, [durationHours, maxDurationHours, onDurationChange]);

  const handleDateChange = (e) => {
    const value = e.target.value;
    if (!value) return;
    // Never allow dates before today or beyond the booking window.
    const clamped = value < todayIso ? todayIso : value > maxDateIso ? maxDateIso : value;
    onDateChange(clamped);
  };

  const startMin = startTime ? timeToMinutes(startTime) : null;

  // Gently pull the start time into the allowed range (e.g. the default
  // 08:00 when it is already afternoon, or after increasing duration).
  useEffect(() => {
    if (startMin === null || noTimeRemaining || latest < earliest) return;
    if (startMin >= earliest && startMin <= latest) return;

    const clamped = Math.min(Math.max(startMin, earliest), latest);
    const snapped = earliest + Math.floor((clamped - earliest) / 15) * 15;
    onStartTimeChange(minutesToTime(snapped));
  }, [startMin, earliest, latest, noTimeRemaining, onStartTimeChange]);

  let rangeError = null;
  if (!noTimeRemaining && startMin !== null && latest >= earliest) {
    if (startMin < earliest) {
      rangeError = isToday
        ? `Start time can't be earlier than ${formatTimeLabel(minutesToTime(earliest))} (current time).`
        : `Start time can't be earlier than the zone opening time (${formatTimeLabel(operatingHours.open)}).`;
    } else if (startMin > latest) {
      rangeError = `A ${durationHours}-hour booking must start by ${formatTimeLabel(
        minutesToTime(latest)
      )} to stay within operating hours (closes ${formatTimeLabel(minutesToTime(closeMin))}).`;
    }
  }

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
          <input
            id={dateId}
            type="date"
            value={selectedDate}
            min={todayIso}
            max={maxDateIso}
            onChange={handleDateChange}
            className="res-input-field"
          />
        </div>

        <div className="res-form-group" style={{ margin: 0 }}>
          <label htmlFor={startTimeId} className="res-label" style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Start Time</label>
          <input
            id={startTimeId}
            type="time"
            step={900}
            value={startTime}
            min={minutesToTime(earliest)}
            max={latest >= earliest ? minutesToTime(latest) : undefined}
            onChange={(e) => onStartTimeChange(e.target.value)}
            className="res-input-field"
            disabled={noTimeRemaining}
          />
        </div>

        <div className="res-form-group" style={{ margin: 0 }}>
          <label htmlFor={durationId} className="res-label" style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Duration</label>
          <select
            id={durationId}
            value={durationHours}
            onChange={(e) => onDurationChange(Number(e.target.value))}
            className="res-select-field"
            disabled={noTimeRemaining}
          >
            {noTimeRemaining ? (
              <option value="">No duration available</option>
            ) : (
              durationOptions.map((hrs) => (
                <option key={hrs} value={hrs}>
                  {hrs} {hrs === 1 ? 'hour' : 'hours'}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {!noTimeRemaining && (
        <p className="res-helper-text" style={{ marginTop: '8px' }}>
          Zone hours: {formatTimeLabel(operatingHours.open)} – {formatTimeLabel(minutesToTime(closeMin))}
          {isToday ? ' · same-day bookings can only use the remaining time today' : ''}
        </p>
      )}

      {noTimeRemaining && (
        <p className="res-error-text" style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Icon name="warning" size={12} />
          <span>No remaining parking time today within operating hours. Please select a later date.</span>
        </p>
      )}

      {rangeError && (
        <p className="res-error-text" style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Icon name="warning" size={12} />
          <span>{rangeError}</span>
        </p>
      )}

      {error && (
        <p className="res-error-text" style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Icon name="warning" size={12} />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};
