import React from 'react';
import { Icon } from './Icon';

export const Select = ({
  label,
  error,
  helperText,
  options,
  className = '',
  id,
  ...props
}) => {
  const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="res-form-group">
      {label && (
        <label htmlFor={selectId} className="res-label">
          {label}
        </label>
      )}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <select
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error && selectId ? `${selectId}-error` : undefined}
          className={`res-select-field ${error ? 'res-input-field--error' : ''} ${className}`}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <div style={{ position: 'absolute', right: '12px', pointerEvents: 'none', color: 'var(--color-text-muted)', display: 'flex' }}>
          <Icon name="chevronDown" size={16} />
        </div>
      </div>
      {error && <p id={selectId ? `${selectId}-error` : undefined} className="res-error-text">{error}</p>}
      {helperText && !error && <p className="res-helper-text">{helperText}</p>}
    </div>
  );
};
