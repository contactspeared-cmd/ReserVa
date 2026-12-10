import React, { useId } from 'react';
import { Icon } from './Icon';
import {
  DEFAULT_OPERATING_HOURS,
  formatTimeLabel,
  getStartTimeRange,
  minutesToTime,
  timeToMinutes,
} from '../../utils/operatingHours';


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
  maxDurationHours = 8,
  error,
}) => {
  const durationChoices = Array.from({ length: maxDurationHours }, (_, i) => i + 1);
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

  const remainingMinutes = Math.max(0, closeMin - earliest);
  const noTimeRemaining = remainingMinutes < 60;

  const handleDateChange = (e) => {
    const value = e.target.value;
    if (!value) return;
    // Never allow dates before today or beyond the booking window.
    const clamped = value < todayIso ? todayIso : value > maxDateIso ? maxDateIso : value;
    onDateChange(clamped);
  };

  const startMin = startTime ? timeToMinutes(startTime) : null;

  let rangeError = null;
  if (!noTimeRemaining && startMin !== null) {
    if (latest < earliest) {
      rangeError = `A ${durationHours}-hour booking does not fit in the remaining operating hours${
        isToday ? ' today' : ''
      }. Shorten the duration or choose an earlier start time.`;
    } else if (startMin < earliest) {
      rangeError = isToday
        ? `Start time can't be earlier than ${formatTimeLabel(minutesToTime(earliest))} (current time).`
        : `Start time can't be earlier than the zone opening time (${formatTimeLabel(operatingHours.open)}).`;
    } else if (startMin > latest) {
      rangeError = `A ${durationHours}-hour booking must start by ${formatTimeLabel(
        minutesToTime(latest)
      )} to stay within operating hours (closes ${formatTimeLabel(minutesToTime(closeMin))}).`;
    }
  }

  const messages = [
    noTimeRemaining ? 'No parking time is left today within opening hours. Choose a later date.' : null,
    rangeError,
    error,
  ].filter(Boolean);

  return (
    <fieldset className="res-datetime" style={{ border: 0, minWidth: 0 }}>
      {label && <legend className="res-label" style={{ marginBottom: 'var(--space-2)' }}>{label}</legend>}
      <div className="res-datetime__grid">
        <div className="res-form-group res-form-group--flush">
          <label htmlFor={dateId} className="res-label">Date</label>
          <input id={dateId} type="date" value={selectedDate} min={todayIso} max={maxDateIso} onChange={handleDateChange} className="res-input-field" />
        </div>

        <div className="res-form-group res-form-group--flush">
          <label htmlFor={startTimeId} className="res-label">Start time</label>
          <input
            id={startTimeId}
            type="time"
            step={900}
            value={startTime}
            min={minutesToTime(earliest)}
            max={latest >= earliest ? minutesToTime(latest) : undefined}
            onChange={(e) => onStartTimeChange(e.target.value)}
            className={`res-input-field ${rangeError ? 'res-input-field--error' : ''}`}
            disabled={noTimeRemaining}
            aria-invalid={rangeError ? 'true' : undefined}
          />
        </div>

        <div className="res-form-group res-form-group--flush">
          <label htmlFor={durationId} className="res-label">Duration</label>
          <div className="res-field">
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
                durationChoices.map((hrs) => (
                  <option key={hrs} value={hrs}>
                    {hrs} {hrs === 1 ? 'hour' : 'hours'}
                  </option>
                ))
              )}
            </select>
            <span className="res-field__icon res-field__icon--right">
              <Icon name="chevronDown" size={16} />
            </span>
          </div>
        </div>
      </div>

      {!noTimeRemaining && startMin !== null && (
        <div className="res-duration-estimate" role="status">
          <Icon name="clock" size={12} />
          <span>
            Total: <strong>{durationHours} {durationHours === 1 ? 'hour' : 'hours'}</strong> · {formatTimeLabel(startTime)} –{' '}
            {formatTimeLabel(minutesToTime(startMin + durationHours * 60))}
          </span>
        </div>
      )}

      {!noTimeRemaining && (
        <p className="res-helper-text" style={{ marginTop: 'var(--space-2)' }}>
          Bookable {formatTimeLabel(operatingHours.open)} – {formatTimeLabel(minutesToTime(closeMin))}
          {isToday ? '. For today, only the time that’s left can be booked.' : '.'}
        </p>
      )}

      {messages.map((m) => (
        <p key={m} className="res-error-text" role="alert" style={{ marginTop: 'var(--space-2)' }}>
          <Icon name="warning" size={13} />
          <span>{m}</span>
        </p>
      ))}
    </fieldset>
  );
};
