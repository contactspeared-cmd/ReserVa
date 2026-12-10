import React from 'react';

/** Tick any number of parking zones. `value` is a list of zone ids. */
export function ZoneChecklist({ zones, value, onChange, label = 'Parking zones', helperText }) {
  const all = zones.length > 0 && zones.every((z) => value.includes(z.id));
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
      <legend className="res-label" style={{ fontWeight: 600, marginBottom: 'var(--space-2)' }}>{label}</legend>
      <div className="res-stack res-stack--sm" style={{ maxHeight: 220, overflowY: 'auto' }}>
        {zones.length > 1 && (
          <label className="res-checkbox">
            <input type="checkbox" checked={all} onChange={() => onChange(all ? [] : zones.map((z) => z.id))} />
            <strong>All zones</strong>
          </label>
        )}
        {zones.map((z) => (
          <label key={z.id} className="res-checkbox">
            <input type="checkbox" checked={value.includes(z.id)} onChange={() => toggle(z.id)} />
            {z.name}
          </label>
        ))}
        {zones.length === 0 && <p className="res-text-sm res-text-muted">No zones yet. Add one first.</p>}
      </div>
      {helperText && <p className="res-helper-text">{helperText}</p>}
    </fieldset>
  );
}
