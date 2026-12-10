import React, { useState } from 'react';
import { Icon } from './Icon';

// A password field with an eye button to show or hide what was typed.
// Takes the same props as <Input> (label, error, helperText, id, and any <input> props).
export const PasswordInput = ({ label, error, helperText, className = '', id, ...props }) => {
  const [visible, setVisible] = useState(false);
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  const messageId = inputId ? `${inputId}-${error ? 'error' : 'helper'}` : undefined;

  return (
    <div className="res-form-group">
      {label && (
        <label htmlFor={inputId} className="res-label">
          {label}
        </label>
      )}
      <div className="res-password-field">
        <input
          id={inputId}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || helperText ? messageId : undefined}
          className={`res-input-field ${error ? 'res-input-field--error' : ''} ${className}`}
          {...props}
        />
        <button
          type="button"
          className="res-password-field__toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          title={visible ? 'Hide password' : 'Show password'}
        >
          <Icon name={visible ? 'eyeOff' : 'eye'} size={18} />
        </button>
      </div>
      {error && <p id={messageId} className="res-error-text">{error}</p>}
      {helperText && !error && <p id={messageId} className="res-helper-text">{helperText}</p>}
    </div>
  );
};
