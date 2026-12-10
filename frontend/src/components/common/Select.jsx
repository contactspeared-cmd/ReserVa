import React, { useId } from 'react';
import { Icon } from './Icon';

/** Native select with label and chevron. Pass `label` or `aria-label`. */
export const Select = ({
  label,
  error,
  helperText,
  options,
  className = '',
  groupClassName = '',
  id,
  optional,
  ...props
}) => {
  const autoId = useId();
  const selectId = id || autoId;
  const msgId = `${selectId}-msg`;

  return (
    <div className={`res-form-group ${groupClassName}`.trim()}>
      {label && (
        <label htmlFor={selectId} className="res-label">
          {label}
          {optional && <span className="res-label__optional"> (optional)</span>}
        </label>
      )}
      <div className="res-field">
        <select
          id={selectId}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error || helperText ? msgId : undefined}
          className={`res-select-field ${error ? 'res-input-field--error' : ''} ${className}`.trim()}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <span className="res-field__icon res-field__icon--right">
          <Icon name="chevronDown" size={16} />
        </span>
      </div>
      {error ? (
        <p id={msgId} className="res-error-text" role="alert">
          {error}
        </p>
      ) : (
        helperText && (
          <p id={msgId} className="res-helper-text">
            {helperText}
          </p>
        )
      )}
    </div>
  );
};
