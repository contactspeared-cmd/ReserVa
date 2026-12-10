import React from 'react';
import { Input } from '../common/Input';
import { parseOperatingHours, timeToMinutes, formatTimeLabel } from '../../utils/operatingHours';

/** Two time inputs that read/write the "HH:MM - HH:MM" format the API expects. */
export function OperatingHoursField({ value, onChange, error }) {
  const { open, close } = parseOperatingHours(value);
  const update = (next) => onChange(`${next.open} - ${next.close}`);
  const invalid = timeToMinutes(open) >= timeToMinutes(close);

  return (
    <fieldset className="res-form-group" style={{ border: 0 }}>
      <legend className="res-label" style={{ marginBottom: 6 }}>Opening hours</legend>
      <div className="res-grid-2" style={{ gap: 'var(--space-3)' }}>
        <Input label="Opens" type="time" groupClassName="res-form-group--flush" value={open} onChange={(e) => update({ open: e.target.value, close })} />
        <Input label="Closes" type="time" groupClassName="res-form-group--flush" value={close} onChange={(e) => update({ open, close: e.target.value })} />
      </div>
      {invalid || error ? (
        <p className="res-error-text" role="alert">{error || 'Closing time must be after opening time.'}</p>
      ) : (
        <p className="res-helper-text">
          Open {formatTimeLabel(open)} to {formatTimeLabel(close)}. Bookings still end by the daily cut-off.
        </p>
      )}
    </fieldset>
  );
}

export function hoursAreValid(value) {
  const { open, close } = parseOperatingHours(value);
  return timeToMinutes(open) < timeToMinutes(close);
}
